import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { requireApiSession } from "@/server/modules/iam";
import type { Database } from "@/server/shared/db/client";
import { rateLimits } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { testEnv } from "../../../../../tests/test-env";
import { POST as createAccount } from "../account/route";
import { POST as sendCode } from "../otp/route";
import { DELETE, POST } from "./route";

// As rotas usam a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

const EMAIL = "ana@exemplo.com.br";
const PASSWORD = "uma senha bem comprida";

let db: Database;
let close: () => Promise<void>;

const request = (path: string, body: unknown, origin = testEnv.APP_URL) =>
  new Request(`${testEnv.APP_URL}${path}`, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });

// A conta é criada pelas rotas do cadastro, com o e-mail simulado.
beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
  const resend = vi.fn<typeof fetch>(async () => Response.json({ id: "1" }));
  vi.stubGlobal("fetch", resend);
  await sendCode(request("/api/auth/otp", { email: EMAIL }), {});
  const sent = JSON.parse(String(resend.mock.calls[0][1]?.body));
  const code = /\d{6}/.exec(sent.text)![0];
  const fields = { name: "Ana Souza", email: EMAIL, password: PASSWORD, code };
  await createAccount(request("/api/auth/account", fields), {});
  vi.unstubAllGlobals();
});
beforeEach(async () => {
  await db.delete(rateLimits);
});
afterAll(() => close());

const enter = (body: unknown, origin?: string) =>
  POST(request("/api/auth/session", body, origin), {});

/** Tudo o que quem chamou consegue observar da resposta. */
const observable = async (response: Response) => ({
  status: response.status,
  headers: Object.fromEntries(response.headers),
  body: await response.text(),
});

describe("POST /api/auth/session", () => {
  it("abre a sessão com o e-mail e a senha", async () => {
    const response = await enter({
      email: " ANA@exemplo.com.br ",
      password: PASSWORD,
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const [pair, ...attributes] = response.headers
      .get("set-cookie")!
      .split("; ");
    expect(pair).toMatch(/^qrypt_session=[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(attributes.map((item) => item.toLowerCase())).toEqual(
      expect.arrayContaining([
        "path=/",
        "max-age=28800",
        "secure",
        "httponly",
        "samesite=lax",
      ]),
    );
    expect(attributes.join()).not.toMatch(/domain=/i);
    const next = new Request(testEnv.APP_URL, { headers: { cookie: pair } });
    await expect(requireApiSession(next)).resolves.toEqual({
      userId: expect.any(String),
    });
  });

  it("responde o mesmo para senha errada e e-mail sem conta", async () => {
    const wrong = await observable(
      await enter({ email: EMAIL, password: "senha errada" }),
    );
    const unknown = await observable(
      await enter({ email: "bia@exemplo.com.br", password: PASSWORD }),
    );

    expect(wrong.status).toBe(401);
    expect(JSON.parse(wrong.body).error).toEqual({
      code: "INVALID_CREDENTIALS",
      message: "E-mail ou senha incorretos.",
    });
    expect(unknown).toEqual(wrong);
  });

  it.each<[string, unknown]>([
    ["e-mail inválido", { email: "ana", password: PASSWORD }],
    ["sem senha", { email: EMAIL, password: "" }],
    ["senha longa demais", { email: EMAIL, password: "a".repeat(129) }],
    ["só o e-mail", { email: EMAIL }],
  ])("recusa %s sem contar uma tentativa", async (_, body) => {
    const response = await enter(body);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
    expect(await db.select().from(rateLimits)).toEqual([]);
  });

  it("recusa o pedido de outro site", async () => {
    const response = await enter(
      { email: EMAIL, password: PASSWORD },
      "https://golpe.example",
    );

    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("DELETE /api/auth/session", () => {
  const leave = (origin: string = testEnv.APP_URL) =>
    DELETE(
      new Request(`${testEnv.APP_URL}/api/auth/session`, {
        method: "DELETE",
        headers: { origin },
      }),
      {},
    );

  it("apaga o cookie, mesmo sem uma sessão válida", async () => {
    const response = await leave();

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^qrypt_session=;/);
    expect(cookie).toMatch(/max-age=0/i);
  });

  it("não encerra a sessão a pedido de outro site", async () => {
    const response = await leave("https://golpe.example");

    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
