import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { otpCodes, rateLimits, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { testEnv } from "../../../../../tests/test-env";
import { POST } from "./route";

// A rota usa a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

let db: Database;
let close: () => Promise<void>;
const resend = vi.fn<typeof fetch>();

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
beforeEach(async () => {
  // Relógio parado, para o `Retry-After` não variar entre os pedidos.
  vi.useFakeTimers({ toFake: ["Date"] });
  resend.mockReset();
  resend.mockImplementation(async () => Response.json({ id: "1" }));
  vi.stubGlobal("fetch", resend);
  await db.delete(otpCodes);
  await db.delete(users);
  await db.delete(rateLimits);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(() => close());

function post(body: unknown, origin: string | null = testEnv.APP_URL) {
  return POST(
    new Request(`${testEnv.APP_URL}/api/auth/otp`, {
      method: "POST",
      headers: origin ? { origin } : {},
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );
}

/** Tudo o que quem chamou consegue observar da resposta. */
const observable = async (response: Response) => ({
  status: response.status,
  headers: Object.fromEntries(response.headers),
  body: await response.text(),
});

describe("POST /api/auth/otp", () => {
  it("responde o mesmo para e-mails com e sem conta", async () => {
    const account = { displayName: "Ana", passwordHash: "nenhum" };
    await db.insert(users).values([
      { ...account, email: "ativa@exemplo.com.br" },
      { ...account, email: "banida@exemplo.com.br", status: "BANIDA" },
    ]);
    const emails = [
      "ativa@exemplo.com.br",
      "banida@exemplo.com.br",
      "nova@exemplo.com.br",
    ];

    const first = [];
    for (const email of emails) {
      first.push(await observable(await post({ email })));
    }
    // O pedido repetido também não pode diferenciar as contas.
    const again = [];
    for (const email of emails) {
      again.push(await observable(await post({ email })));
    }

    expect(first[0]).toMatchObject({
      status: 200,
      body: JSON.stringify({ resendAfterSeconds: 60 }),
    });
    expect(first[0].headers["cache-control"]).toBe("no-store");
    expect(first[1]).toEqual(first[0]);
    expect(first[2]).toEqual(first[0]);
    expect(again[0].status).toBe(429);
    expect(again[1]).toEqual(again[0]);
    expect(again[2]).toEqual(again[0]);
    expect(resend).toHaveBeenCalledTimes(emails.length);
    // Só o e-mail novo recebe um código; a diferença fica na caixa do dono.
    const texts = resend.mock.calls.map(
      ([, init]) => JSON.parse(String(init?.body)).text as string,
    );
    expect(texts.map((text) => /\d{6}/.test(text))).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("envia para o e-mail normalizado", async () => {
    await post({ email: "  Ana@Exemplo.COM.br " });

    expect(await db.select().from(otpCodes)).toMatchObject([
      { email: "ana@exemplo.com.br" },
    ]);
  });

  it.each<[string, unknown]>([
    ["e-mail inválido", { email: "ana" }],
    ["e-mail longo demais", { email: `${"a".repeat(250)}@exemplo.com.br` }],
    ["sem e-mail", {}],
    ["corpo que não é JSON", "email=ana@exemplo.com.br"],
  ])("recusa %s", async (_, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: {
        code: "INVALID_REQUEST",
        message: "Informe um e-mail válido.",
      },
    });
    expect(resend).not.toHaveBeenCalled();
  });

  it.each([null, "https://golpe.example"])(
    "recusa a origem %s sem enviar nada",
    async (origin) => {
      const response = await post({ email: "ana@exemplo.com.br" }, origin);

      expect(response.status).toBe(403);
      expect(resend).not.toHaveBeenCalled();
    },
  );

  it("responde 503 e registra o motivo, sem o e-mail nem o código", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    resend.mockImplementation(async () => new Response("{}", { status: 403 }));

    const response = await post({ email: "ana@exemplo.com.br" });

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("EMAIL_UNAVAILABLE");
    const written = log.mock.calls.flat().join("\n");
    expect(written).toContain("Resend respondeu 403");
    expect(written).not.toContain("ana@exemplo.com.br");
    const sent = JSON.parse(String(resend.mock.calls[0][1]?.body));
    expect(written).not.toContain(/\d{6}/.exec(sent.text)![0]);
  });
});
