import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { config } from "@/server/shared/config";
import type { Database } from "@/server/shared/db/client";
import { otpCodes, rateLimits, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { testEnv } from "../../../../../tests/test-env";
import { POST as sendCode } from "../otp/route";
import { POST } from "./route";

// As rotas usam a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

const EMAIL = "ana@exemplo.com.br";
const NAME = "Ana Souza";
const PASSWORD = "uma senha bem comprida";
const resend = vi.fn<typeof fetch>(async () => Response.json({ id: "1" }));

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
beforeEach(async () => {
  resend.mockClear();
  vi.stubGlobal("fetch", resend);
  // Só o relógio é simulado, para o código poder vencer.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
  await db.delete(otpCodes);
  await db.delete(users);
  await db.delete(rateLimits);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => close());

const request = (path: string, body: unknown, origin = testEnv.APP_URL) =>
  new Request(`${testEnv.APP_URL}${path}`, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });

const create = (
  code: string,
  fields: Record<string, unknown> = {},
  origin?: string,
) =>
  POST(
    request(
      "/api/auth/account",
      { name: NAME, email: EMAIL, password: PASSWORD, code, ...fields },
      origin,
    ),
    {},
  );

/** Pede um código pela rota e lê o que foi mandado ao serviço de e-mail. */
async function receive(): Promise<string> {
  await sendCode(request("/api/auth/otp", { email: EMAIL }), {});
  const body = JSON.parse(String(resend.mock.calls.at(-1)![1]?.body));
  return /\d{6}/.exec(body.text)![0];
}

const wrong = (code: string) => (code === "000000" ? "000001" : "000000");

async function expectRefused(response: Response) {
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: {
      code: "INVALID_CODE",
      message: "Código inválido ou vencido. Digite de novo ou peça um novo.",
    },
  });
}

describe("POST /api/auth/account", () => {
  it("cria a conta com o código certo, ainda sem sessão", async () => {
    const response = await create(await receive(), {
      name: "  Ana Souza  ",
      email: " ANA@exemplo.com.br",
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(await db.select().from(users)).toMatchObject([
      { email: EMAIL, displayName: NAME },
    ]);
  });

  it("grava o nome em uma só linha", async () => {
    await create(await receive(), { name: "Ana\t\n  Souza" });

    expect(await db.select().from(users)).toMatchObject([
      { displayName: "Ana Souza" },
    ]);
  });

  it("recusa o código vencido", async () => {
    const code = await receive();
    vi.advanceTimersByTime(config.otp.ttlMs);

    await expectRefused(await create(code));
  });

  it("recusa o código já usado", async () => {
    const code = await receive();
    await create(code);

    await expectRefused(await create(code));
  });

  it("recusa o código certo acima do limite de tentativas", async () => {
    const code = await receive();
    for (let attempt = 0; attempt < config.otp.maxAttempts; attempt += 1) {
      await expectRefused(await create(wrong(code)));
    }

    await expectRefused(await create(code));
    expect(await db.select().from(users)).toEqual([]);
  });

  it.each<[string, Record<string, unknown>]>([
    ["código curto", { code: "12345" }],
    ["código com letra", { code: "12a456" }],
    ["sem nome", { name: "   " }],
    ["nome longo demais", { name: "a".repeat(121) }],
    ["nome só de pontuação", { name: "..." }],
    ["nome invisível", { name: "\u200B\u3164\u00AD" }],
    ["nome com caractere de controle", { name: "Ana\u0007" }],
    ["nome que inverte o texto", { name: "Ana \u202Eazuos" }],
    ["senha curta", { password: "1234567" }],
    ["senha longa demais", { password: "a".repeat(129) }],
    ["e-mail inválido", { email: "ana" }],
  ])("recusa %s sem gastar uma tentativa", async (_, fields) => {
    const code = await receive();

    const response = await create(code, fields);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
    expect(await db.select().from(otpCodes)).toMatchObject([{ attempts: 0 }]);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("recusa o pedido de outro site", async () => {
    const response = await create(
      await receive(),
      {},
      "https://golpe.example",
    );

    expect(response.status).toBe(403);
    expect(await db.select().from(users)).toEqual([]);
  });
});
