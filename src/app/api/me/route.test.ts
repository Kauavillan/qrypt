import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setSessionCookie } from "@/server/modules/iam";
import type { Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { testEnv } from "../../../../tests/test-env";
import { GET, PATCH } from "./route";

// As rotas usam a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

const EMAIL = "ana@exemplo.com.br";
const NAME = "Ana Souza";

let db: Database;
let close: () => Promise<void>;
let anaId: string;
let biaId: string;
let cookie: string;

async function insertAccount(email: string, displayName: string) {
  const [created] = await db
    .insert(users)
    .values({ email, displayName, passwordHash: "hash" })
    .returning();
  return created;
}

const row = async (id: string) =>
  (await db.select().from(users).where(eq(users.id, id)))[0];

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
beforeEach(async () => {
  await db.delete(users);
  const ana = await insertAccount(EMAIL, NAME);
  anaId = ana.id;
  biaId = (await insertAccount("bia@exemplo.com.br", "Bia Lima")).id;
  const response = new NextResponse();
  await setSessionCookie(response, {
    userId: ana.id,
    sessionVersion: ana.sessionVersion,
  });
  cookie = response.headers.get("set-cookie")!.split(";")[0];
});
afterAll(() => close());

const url = `${testEnv.APP_URL}/api/me`;

const read = (headers: HeadersInit = { cookie }) =>
  GET(new Request(url, { headers }), {});

/** Sem `origin` nos cabeçalhos informados, o pedido vai sem ele. */
const save = (
  body: unknown,
  headers: HeadersInit = { cookie, origin: testEnv.APP_URL },
) =>
  PATCH(
    new Request(url, {
      method: "PATCH",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );

const errorCode = async (response: Response) =>
  ((await response.json()) as { error: { code: string } }).error.code;

describe("GET /api/me", () => {
  it("devolve o perfil de quem entrou, sem cache", async () => {
    const response = await read();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toStrictEqual({
      displayName: NAME,
      email: EMAIL,
    });
  });

  it("pede a sessão", async () => {
    const response = await read({});

    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("UNAUTHENTICATED");
  });
});

describe("PATCH /api/me", () => {
  it("grava o nome em uma só linha e devolve o perfil", async () => {
    const response = await save({ displayName: "  Padaria\t da\n Ana  " });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toStrictEqual({
      displayName: "Padaria da Ana",
      email: EMAIL,
    });
    expect((await row(anaId)).displayName).toBe("Padaria da Ana");
  });

  it.each([
    ["vazio", { displayName: "" }],
    ["só de espaços", { displayName: "   " }],
    // Conta como letra, mas não aparece na tela.
    ["invisível", { displayName: "\u3164\u3164" }],
    ["longo demais", { displayName: "a".repeat(121) }],
    ["com inversão de direção", { displayName: "Ana \u202Eavlis" }],
    ["com caractere de controle", { displayName: "Ana\u0007" }],
    ["que não é texto", { displayName: 123 }],
    ["ausente", {}],
    ["em corpo ilegível", "isto não é JSON"],
  ])("recusa o nome %s, sem alterar o atual", async (_, body) => {
    const response = await save(body);

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("INVALID_REQUEST");
    expect((await row(anaId)).displayName).toBe(NAME);
  });

  it("ignora o que não é o nome", async () => {
    const before = await row(anaId);
    const other = await row(biaId);

    const response = await save({
      displayName: "Nome Novo",
      email: "outro@exemplo.com.br",
      status: "BANNED",
      sessionVersion: 9,
      id: biaId,
      userId: biaId,
    });

    expect(response.status).toBe(200);
    expect(await row(anaId)).toEqual({ ...before, displayName: "Nome Novo" });
    expect(await row(biaId)).toEqual(other);
  });

  it("guarda e devolve marcação HTML como texto comum", async () => {
    const name = '<img src=x onerror="alert(1)">';

    const response = await save({ displayName: name });

    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toMatchObject({ displayName: name });
    expect((await row(anaId)).displayName).toBe(name);
  });

  it.each([
    ["sem sessão", { origin: testEnv.APP_URL }, false, 401],
    ["de outro site", { origin: "https://golpe.example" }, true, 403],
    ["sem origem", {}, true, 403],
  ])("recusa o pedido %s", async (_, headers, signedIn, status) => {
    const response = await save(
      { displayName: "Invasor" },
      signedIn ? { ...headers, cookie } : headers,
    );

    expect(response.status).toBe(status);
    expect((await row(anaId)).displayName).toBe(NAME);
  });
});
