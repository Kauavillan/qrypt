import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { domains, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { apiRoute } from "@/server/shared/http";
import { ensureOwned } from "@/server/shared/ownership";
import { testEnv } from "../../../../../tests/test-env";
import { requireApiSession } from "./guards";
import { SESSION_COOKIE } from "./session-cookie";
import { createSessionToken } from "./session-token";

// A guarda usa a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

let db: Database;
let close: () => Promise<void>;
let ana: { id: string; cookie: string };
let bia: { id: string; cookie: string };
let domainId: string;

async function account(email: string) {
  const [created] = await db
    .insert(users)
    .values({ email, displayName: email, passwordHash: "hash" })
    .returning();
  const token = await createSessionToken({
    userId: created.id,
    sessionVersion: created.sessionVersion,
  });
  return { id: created.id, cookie: `${SESSION_COOKIE}=${token}` };
}

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
  ana = await account("ana@exemplo.com.br");
  bia = await account("bia@exemplo.com.br");
  const [domain] = await db
    .insert(domains)
    .values({
      userId: ana.id,
      hostname: "exemplo.com.br",
      registrableDomain: "exemplo.com.br",
      token: "token",
      tokenExpiresAt: new Date("2030-01-01T00:00:00Z"),
    })
    .returning();
  domainId = domain.id;
});
afterAll(() => close());

/** Uma rota protegida sobre um recurso com dono, como as do painel. */
const GET = apiRoute<string>(async (request, id) => {
  const { userId } = await requireApiSession(request);
  const [found] = await db.select().from(domains).where(eq(domains.id, id));
  return Response.json({ hostname: ensureOwned(found, userId).hostname });
});

const get = async (id: string, cookie?: string) => {
  const headers: HeadersInit = cookie ? { cookie } : {};
  const request = new Request(`${testEnv.APP_URL}/api/domains/${id}`, {
    headers,
  });
  const response = await GET(request, id);
  return { status: response.status, body: await response.json() };
};

describe("rota protegida", () => {
  it("entrega o recurso ao dono", async () => {
    expect(await get(domainId, ana.cookie)).toEqual({
      status: 200,
      body: { hostname: "exemplo.com.br" },
    });
  });

  it("responde a outra conta como se o recurso não existisse", async () => {
    const foreign = await get(domainId, bia.cookie);
    const missing = await get(crypto.randomUUID(), bia.cookie);

    expect(foreign.status).toBe(404);
    expect(foreign).toEqual(missing);
  });

  it.each<[string, Partial<typeof users.$inferInsert>]>([
    ["a versão das sessões mudou", { sessionVersion: 2 }],
    ["a conta foi banida", { status: "BANIDA" }],
  ])("responde 401 a um token autêntico quando %s", async (_, change) => {
    const caio = await account(`${crypto.randomUUID()}@exemplo.com.br`);

    await db.update(users).set(change).where(eq(users.id, caio.id));

    expect((await get(domainId, caio.cookie)).status).toBe(401);
  });

  it.each([undefined, `${SESSION_COOKIE}=forjado`, "outro=valor"])(
    "responde 401 sem uma sessão válida (%j)",
    async (cookie) => {
      expect(await get(domainId, cookie)).toEqual({
        status: 401,
        body: {
          error: {
            code: "UNAUTHENTICATED",
            message: "Entre para continuar.",
          },
        },
      });
    },
  );
});
