import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "@/server/shared/config";
import type { Database } from "@/server/shared/db/client";
import { otpCodes, rateLimits, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { createAccount, signIn } from "./account.service";
import { requestOtp } from "./otp.service";
import { hashPassword, verifyPassword } from "./password";

const EMAIL = "ana@exemplo.com.br";
const NAME = "Ana Souza";
const PASSWORD = "uma senha bem comprida";
const { ttlMs, maxAttempts, resendIntervalMs } = config.otp;

let db: Database;
let close: () => Promise<void>;
let now: number;
let sent: { to: string; code: string }[];
let warned: string[];

beforeAll(async () => ({ db, close } = await createTestDatabase()));
beforeEach(async () => {
  now = Date.parse("2030-01-01T12:00:00Z");
  sent = [];
  warned = [];
  await db.delete(otpCodes);
  await db.delete(users);
  await db.delete(rateLimits);
});
afterAll(() => close());

const clock = { now: () => new Date(now) };
const sender = {
  sendOtp: async (to: string, code: string) => {
    sent.push({ to, code });
  },
  sendAccountExists: async (to: string) => {
    warned.push(to);
  },
};

const request = (email = EMAIL) => requestOtp(email, { db, clock, sender });
const confirm = (code: string, email = EMAIL, password = PASSWORD) =>
  createAccount({ name: NAME, email, password, code }, { db, clock });
const enter = (email = EMAIL, password = PASSWORD) =>
  signIn({ email, password }, { db, clock });

async function insertAccount(status: "ACTIVE" | "BANNED" = "ACTIVE") {
  const passwordHash = await hashPassword(PASSWORD);
  const [account] = await db
    .insert(users)
    .values({ email: EMAIL, displayName: NAME, passwordHash, status })
    .returning();
  return account;
}

/** Pede um código e devolve o que chegou por e-mail. */
async function receive(email = EMAIL): Promise<string> {
  await request(email);
  return sent.at(-1)!.code;
}

const wrong = (code: string) => (code === "000000" ? "000001" : "000000");
const invalid = { code: "INVALID_CODE", status: 400 };

async function failTimes(code: string, times: number) {
  for (let attempt = 0; attempt < times; attempt += 1) {
    await expect(confirm(wrong(code))).rejects.toMatchObject(invalid);
  }
}

describe("pedido do código", () => {
  it("envia o código e grava só o HMAC, sem criar a conta", async () => {
    const code = await receive();

    const rows = await db.select().from(otpCodes);
    expect(sent).toEqual([{ to: EMAIL, code }]);
    expect(rows).toMatchObject([{ email: EMAIL, attempts: 0 }]);
    expect(rows[0].codeHash).toMatch(/^[\w-]{43}$/);
    expect(JSON.stringify(rows)).not.toContain(code);
    expect(rows[0].expiresAt.getTime()).toBe(now + ttlMs);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("só reenvia depois do intervalo mínimo", async () => {
    await request();
    now += resendIntervalMs - 1000;

    await expect(request()).rejects.toMatchObject({
      code: "CODE_RECENTLY_SENT",
      status: 429,
      headers: { "Retry-After": "1" },
    });
    expect(sent).toHaveLength(1);

    now += 1000;
    await request();
    expect(sent).toHaveLength(2);
  });

  it("limita os envios por hora para o mesmo e-mail", async () => {
    const { limit } = config.rateLimits.otpRequest;
    for (let call = 0; call < limit; call += 1) {
      await request();
      now += resendIntervalMs;
    }

    await expect(request()).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(sent).toHaveLength(limit);
  });

  it("envia um só código com pedidos simultâneos", async () => {
    const results = await Promise.allSettled([request(), request(), request()]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const result of results.filter((r) => r.status === "rejected")) {
      expect(result.reason).toMatchObject({ code: "CODE_RECENTLY_SENT" });
    }
    expect(sent).toHaveLength(1);
  });

  it("descarta o código quando o e-mail não sai, e permite pedir de novo", async () => {
    const cause = new Error("Resend respondeu 500");
    const broken = { ...sender, sendOtp: () => Promise.reject(cause) };

    await expect(
      requestOtp(EMAIL, { db, clock, sender: broken }),
    ).rejects.toMatchObject({
      code: "EMAIL_UNAVAILABLE",
      status: 503,
      cause,
    });
    expect(await db.select().from(otpCodes)).toEqual([]);

    await request();
    expect(sent).toHaveLength(1);
  });
});

describe("falha no reenvio", () => {
  it("mantém valendo o código que já tinha chegado", async () => {
    const code = await receive();
    now += resendIntervalMs;
    const broken = {
      ...sender,
      sendOtp: () => Promise.reject(new Error("fora do ar")),
    };

    await expect(
      requestOtp(EMAIL, { db, clock, sender: broken }),
    ).rejects.toMatchObject({ code: "EMAIL_UNAVAILABLE" });

    await expect(confirm(code)).resolves.toHaveProperty("userId");
  });

  it("não reabre o anterior se o novo chegou e foi usado", async () => {
    const old = await receive();
    now += resendIntervalMs;
    // O e-mail chega, mas a resposta do serviço se perde.
    const lost = {
      ...sender,
      sendOtp: async (to: string, code: string) => {
        await sender.sendOtp(to, code);
        await confirm(code);
        throw new Error("tempo esgotado");
      },
    };

    await expect(
      requestOtp(EMAIL, { db, clock, sender: lost }),
    ).rejects.toMatchObject({ code: "EMAIL_UNAVAILABLE" });

    await expect(confirm(old)).rejects.toMatchObject(invalid);
  });
});

describe("confirmação do código", () => {
  it("cria a conta com o nome e só o hash da senha", async () => {
    const session = await confirm(await receive());

    expect(session).toEqual({
      userId: expect.any(String),
      sessionVersion: 1,
    });
    const [account] = await db.select().from(users);
    expect(account).toMatchObject({
      id: session.userId,
      email: EMAIL,
      displayName: NAME,
      status: "ACTIVE",
    });
    expect(account.passwordHash).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, account.passwordHash)).toBe(true);
  });

  it("recusa o código já usado", async () => {
    const code = await receive();
    await confirm(code);

    await expect(confirm(code)).rejects.toMatchObject(invalid);
  });

  it("aceita uma só de duas confirmações simultâneas", async () => {
    const code = await receive();

    const results = await Promise.allSettled([confirm(code), confirm(code)]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")?.reason).toMatchObject(
      invalid,
    );
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("aceita o código até o último instante do prazo", async () => {
    const code = await receive();
    now += ttlMs - 1;

    await expect(confirm(code)).resolves.toHaveProperty("userId");
  });

  it("recusa o código vencido", async () => {
    const code = await receive();
    now += ttlMs;

    await expect(confirm(code)).rejects.toMatchObject(invalid);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("aceita o código certo na última tentativa", async () => {
    const code = await receive();
    await failTimes(code, maxAttempts - 1);

    await expect(confirm(code)).resolves.toHaveProperty("userId");
  });

  it("recusa o código certo depois do limite de tentativas", async () => {
    const code = await receive();
    await failTimes(code, maxAttempts);

    await expect(confirm(code)).rejects.toMatchObject(invalid);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("não passa do limite com tentativas simultâneas", async () => {
    const code = await receive();

    await Promise.allSettled(
      Array.from({ length: maxAttempts * 2 }, () => confirm(wrong(code))),
    );

    expect(await db.select().from(otpCodes)).toMatchObject([
      { attempts: maxAttempts },
    ]);
  });

  it("um código novo invalida o anterior", async () => {
    const old = await receive();
    now += resendIntervalMs;
    let current = await receive();
    // Os dois sorteios podem coincidir; aí não haveria o que recusar.
    while (current === old) {
      now += resendIntervalMs;
      current = await receive();
    }

    await expect(confirm(old)).rejects.toMatchObject(invalid);
    await expect(confirm(current)).resolves.toHaveProperty("userId");
  });

  it("não vale para outro e-mail", async () => {
    const code = await receive();

    await expect(confirm(code, "bia@exemplo.com.br")).rejects.toMatchObject(
      invalid,
    );
  });

  it("limita as tentativas por hora para o mesmo e-mail", async () => {
    const { limit } = config.rateLimits.otpVerify;
    await failTimes("123456", limit);

    await expect(confirm("123456")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });

  it("não altera uma conta que já existe, nem com o código certo", async () => {
    const code = await receive();
    const before = await insertAccount();

    await expect(
      confirm(code, EMAIL, "senha de outra pessoa"),
    ).rejects.toMatchObject(invalid);
    expect(await db.select().from(users)).toEqual([before]);
  });
});

describe("pedido para um e-mail que já tem conta", () => {
  it("avisa o dono, sem mandar o código", async () => {
    await insertAccount();

    await request();

    expect(warned).toEqual([EMAIL]);
    expect(sent).toEqual([]);
  });

  it("falha como um e-mail novo quando o aviso não sai", async () => {
    await insertAccount();
    const broken = {
      ...sender,
      sendAccountExists: () => Promise.reject(new Error("fora do ar")),
    };

    await expect(
      requestOtp(EMAIL, { db, clock, sender: broken }),
    ).rejects.toMatchObject({ code: "EMAIL_UNAVAILABLE", status: 503 });
    expect(await db.select().from(otpCodes)).toEqual([]);
  });

  it("segue o mesmo intervalo de um e-mail novo", async () => {
    await insertAccount();
    await request();

    await expect(request()).rejects.toMatchObject({
      code: "CODE_RECENTLY_SENT",
    });
    expect(warned).toHaveLength(1);
  });
});

describe("entrada com e-mail e senha", () => {
  it("devolve a conta de quem acerta a senha", async () => {
    const account = await insertAccount();

    await expect(enter()).resolves.toEqual({
      userId: account.id,
      sessionVersion: 1,
    });
  });

  it("entra logo depois de criar a conta", async () => {
    const created = await confirm(await receive());

    await expect(enter()).resolves.toEqual(created);
  });

  it("dá o mesmo erro para senha errada e e-mail sem conta", async () => {
    await insertAccount();
    const refused = {
      code: "INVALID_CREDENTIALS",
      message: "E-mail ou senha incorretos.",
      status: 401,
    };

    await expect(enter(EMAIL, "senha errada")).rejects.toMatchObject(refused);
    await expect(enter("bia@exemplo.com.br")).rejects.toMatchObject(refused);
  });

  it("só diz que a conta está bloqueada a quem sabe a senha", async () => {
    await insertAccount("BANNED");

    await expect(enter(EMAIL, "senha errada")).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    await expect(enter()).rejects.toMatchObject({
      code: "ACCOUNT_BLOCKED",
      status: 403,
    });
  });

  it("limita as tentativas para o mesmo e-mail, mesmo com a senha certa", async () => {
    await insertAccount();
    const { limit, windowMs } = config.rateLimits.login;
    for (let attempt = 0; attempt < limit; attempt += 1) {
      await expect(enter(EMAIL, "senha errada")).rejects.toMatchObject({
        code: "INVALID_CREDENTIALS",
      });
    }

    await expect(enter()).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });

    now += windowMs;
    await expect(enter()).resolves.toHaveProperty("userId");
  });
});
