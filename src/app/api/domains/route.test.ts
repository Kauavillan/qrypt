import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setSessionCookie } from "@/server/modules/iam";
import type { Database } from "@/server/shared/db/client";
import { domains, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { testEnv } from "../../../../tests/test-env";
import { GET as detail } from "./[id]/route";
import { POST as renew } from "./[id]/token/route";
import { GET as list, POST as register } from "./route";

// As rotas usam a conexão padrão, aqui apontada para o banco de teste.
const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

const DAY = 24 * 60 * 60 * 1000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

interface Account {
  id: string;
  cookie: string;
}

interface Detail {
  id: string;
  hostname: string;
  status: string;
  statusReason: string | null;
  ownershipVerified: boolean;
  tokenExpiresAt: string | null;
  record: { name: string; value: string } | null;
}

type Row = typeof domains.$inferSelect;

let db: Database;
let close: () => Promise<void>;
let ana: Account;
let bia: Account;

async function account(email: string): Promise<Account> {
  const [created] = await db
    .insert(users)
    .values({ email, displayName: email, passwordHash: "hash" })
    .returning();
  const response = new NextResponse();
  await setSessionCookie(response, {
    userId: created.id,
    sessionVersion: created.sessionVersion,
  });
  return {
    id: created.id,
    cookie: response.headers.get("set-cookie")!.split(";")[0],
  };
}

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
beforeEach(async () => {
  await db.delete(domains);
  await db.delete(users);
  ana = await account("ana@exemplo.com.br");
  bia = await account("bia@exemplo.com.br");
});
afterAll(() => close());

const url = `${testEnv.APP_URL}/api/domains`;
const own = (who: Account) => ({
  cookie: who.cookie,
  origin: testEnv.APP_URL,
});
const context = (id: string) => ({ params: Promise.resolve({ id }) });

const add = (
  body: unknown,
  headers: HeadersInit = own(ana),
): Promise<Response> =>
  register(
    new Request(url, {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    {},
  );

const listAs = (headers: HeadersInit = { cookie: ana.cookie }) =>
  list(new Request(url, { headers }), {});

const read = (id: string, headers: HeadersInit = { cookie: ana.cookie }) =>
  detail(new Request(`${url}/${id}`, { headers }), context(id));

const renewAs = (id: string, headers: HeadersInit = own(ana)) =>
  renew(
    new Request(`${url}/${id}/token`, { method: "POST", headers }),
    context(id),
  );

const errorOf = async (response: Response) =>
  ((await response.json()) as { error: { code: string; message: string } })
    .error;

const rows = () => db.select().from(domains);
const row = async (id: string) =>
  (await db.select().from(domains).where(eq(domains.id, id)))[0];

/** Grava um domínio direto no banco, na situação pedida. */
async function stored(changes: Partial<Row> = {}, owner = ana) {
  const [created] = await db
    .insert(domains)
    .values({
      userId: owner.id,
      hostname: "exemplo.com.br",
      registrableDomain: "exemplo.com.br",
      token: "token-antigo",
      tokenExpiresAt: new Date(Date.now() + DAY),
      ...changes,
    })
    .returning();
  return created;
}

const yesterday = () => new Date(Date.now() - DAY);

function expectSevenDaysAhead(value: Date | string | null) {
  const remaining = new Date(value!).getTime() - Date.now();
  expect(remaining).toBeGreaterThan(7 * DAY - 60_000);
  expect(remaining).toBeLessThanOrEqual(7 * DAY);
}

describe("POST /api/domains", () => {
  it("cadastra o domínio normalizado, com o registro a publicar", async () => {
    const response = await add({ hostname: "  Loja.Exemplo.COM.BR. " });

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as Detail;
    const [saved] = await rows();
    expect(saved).toMatchObject({
      userId: ana.id,
      hostname: "loja.exemplo.com.br",
      registrableDomain: "exemplo.com.br",
      status: "PENDING",
      ownershipVerifiedAt: null,
    });
    expect(saved.token).toMatch(TOKEN);
    expectSevenDaysAhead(saved.tokenExpiresAt);
    // Exatamente estes campos: nada sobre a conta vai na resposta.
    expect(body).toEqual({
      id: saved.id,
      hostname: "loja.exemplo.com.br",
      status: "PENDING",
      statusReason: null,
      ownershipVerified: false,
      tokenExpiresAt: saved.tokenExpiresAt.toISOString(),
      record: {
        name: "_qrypt.loja.exemplo.com.br",
        value: `qrypt=${saved.token}`,
      },
    });
  });

  it("dá a cada conta o próprio token para o mesmo domínio", async () => {
    const first = await add({ hostname: "exemplo.com.br" });
    const second = await add({ hostname: "exemplo.com.br" }, own(bia));

    expect([first.status, second.status]).toEqual([201, 201]);
    const saved = await rows();
    expect(saved.map((domain) => domain.userId).sort()).toEqual(
      [ana.id, bia.id].sort(),
    );
    expect(new Set(saved.map((domain) => domain.token)).size).toBe(2);
  });

  it("não repete um domínio na mesma conta, e mantém o token", async () => {
    await add({ hostname: "exemplo.com.br" });
    const [before] = await rows();

    const response = await add({ hostname: "Exemplo.com.br." });

    expect(response.status).toBe(409);
    expect((await errorOf(response)).code).toBe("DOMAIN_ALREADY_REGISTERED");
    expect(await rows()).toEqual([before]);
  });

  it("aceita de novo um domínio que foi removido", async () => {
    await stored({ deletedAt: new Date() });

    expect((await add({ hostname: "exemplo.com.br" })).status).toBe(201);
    expect(await rows()).toHaveLength(2);
  });

  it.each([
    ["192.168.0.1", "endereço IP"],
    ["localhost", "localhost"],
    ["com.br", "sufixo compartilhado"],
    ["https://exemplo.com.br", "Escreva só o nome"],
  ])("recusa %s explicando o motivo", async (hostname, reason) => {
    const response = await add({ hostname });

    expect(response.status).toBe(400);
    const error = await errorOf(response);
    expect(error.code).toBe("INVALID_HOSTNAME");
    expect(error.message).toContain(reason);
    expect(await rows()).toEqual([]);
  });

  it.each<[string, unknown]>([
    ["um corpo ilegível", "{"],
    ["a falta do domínio", {}],
    ["um domínio que não é texto", { hostname: 1 }],
    ["um texto maior que um domínio", { hostname: "a".repeat(254) }],
  ])("recusa %s", async (_, body) => {
    const response = await add(body);

    expect(response.status).toBe(400);
    expect((await errorOf(response)).code).toBe("INVALID_REQUEST");
    expect(await rows()).toEqual([]);
  });

  it("não deixa o corpo escolher a conta nem o estado", async () => {
    await add({
      hostname: "exemplo.com.br",
      userId: bia.id,
      status: "ACTIVE",
      token: "escolhido",
      ownershipVerifiedAt: new Date(),
    });

    const [saved] = await rows();
    expect(saved).toMatchObject({
      userId: ana.id,
      status: "PENDING",
      ownershipVerifiedAt: null,
    });
    expect(saved.token).toMatch(TOKEN);
  });

  it.each<[string, number, () => HeadersInit]>([
    ["sem sessão", 401, () => ({ origin: testEnv.APP_URL })],
    ["sem origem", 403, () => ({ cookie: ana.cookie })],
    [
      "de outro site",
      403,
      () => ({ cookie: ana.cookie, origin: "https://golpe.example" }),
    ],
  ])("recusa um pedido %s", async (_, status, headers) => {
    const response = await add({ hostname: "exemplo.com.br" }, headers());

    expect(response.status).toBe(status);
    expect(await rows()).toEqual([]);
  });
});

describe("GET /api/domains", () => {
  const names = async (response: Response) =>
    ((await response.json()) as { domains: Detail[] }).domains;

  it("lista só os domínios da conta, do mais novo ao mais antigo", async () => {
    await stored({
      hostname: "antigo.com.br",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
    await stored({ hostname: "novo.com.br" });
    await stored({ hostname: "removido.com.br", deletedAt: new Date() });
    await stored({ hostname: "alheio.com.br" }, bia);

    const response = await listAs();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const listed = await names(response);
    expect(listed.map((domain) => domain.hostname)).toEqual([
      "novo.com.br",
      "antigo.com.br",
    ]);
    expect(Object.keys(listed[0]).sort()).toEqual([
      "hostname",
      "id",
      "ownershipVerified",
      "status",
      "statusReason",
    ]);
  });

  it("mostra o token vencido como rejeitado, sem gravar nada", async () => {
    const domain = await stored({ tokenExpiresAt: yesterday() });

    const [listed] = await names(await listAs());

    expect(listed).toMatchObject({
      status: "REJECTED",
      statusReason: "TOKEN_EXPIRED",
    });
    expect(await row(domain.id)).toEqual(domain);
  });

  it("recusa quem não entrou", async () => {
    expect((await listAs({})).status).toBe(401);
  });
});

describe("GET /api/domains/:id", () => {
  it("mostra o registro de um domínio ativo, que segue publicado", async () => {
    const domain = await stored({
      status: "ACTIVE",
      ownershipVerifiedAt: new Date(),
    });

    const response = await read(domain.id);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      id: domain.id,
      hostname: "exemplo.com.br",
      status: "ACTIVE",
      statusReason: null,
      ownershipVerified: true,
      tokenExpiresAt: null,
      record: {
        name: "_qrypt.exemplo.com.br",
        value: "qrypt=token-antigo",
      },
    });
  });

  it("não entrega o registro de um domínio rejeitado", async () => {
    const domain = await stored({ tokenExpiresAt: yesterday() });

    const body = (await (await read(domain.id)).json()) as Detail;

    expect(body).toMatchObject({ record: null, tokenExpiresAt: null });
  });

  it("responde igual para alheio, inexistente, removido e malformado", async () => {
    const foreign = await stored({ hostname: "alheio.com.br" }, bia);
    const removed = await stored({ deletedAt: new Date() });
    const ids = [
      foreign.id,
      "3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11",
      removed.id,
      "1",
      "' or 1=1 --",
    ];

    const answers = await Promise.all(
      ids.map(async (id) => {
        const response = await read(id);
        return { status: response.status, body: await response.json() };
      }),
    );

    expect(answers[0]).toMatchObject({
      status: 404,
      body: { error: { code: "NOT_FOUND" } },
    });
    for (const answer of answers) expect(answer).toEqual(answers[0]);
  });

  it("recusa quem não entrou", async () => {
    const domain = await stored();

    expect((await read(domain.id, {})).status).toBe(401);
  });
});

describe("POST /api/domains/:id/token", () => {
  it.each<[string, Partial<Row>]>([
    [
      "já gravado como rejeitado",
      { status: "REJECTED", statusReason: "TOKEN_EXPIRED" },
    ],
    ["vencido e ainda não processado", {}],
  ])(
    "devolve a pendente, com token novo, o domínio %s",
    async (_, situation) => {
      const domain = await stored({
        ...situation,
        tokenExpiresAt: yesterday(),
        dnsFailureCount: 2,
        lastDnsCheckAt: yesterday(),
        lastDnsFailureAt: yesterday(),
      });

      const response = await renewAs(domain.id);

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      const saved = await row(domain.id);
      expect(saved).toMatchObject({
        status: "PENDING",
        statusReason: null,
        ownershipVerifiedAt: null,
        dnsFailureCount: 0,
        lastDnsCheckAt: null,
        lastDnsFailureAt: null,
      });
      expect(saved.token).toMatch(TOKEN);
      expectSevenDaysAhead(saved.tokenExpiresAt);
      expect(await response.json()).toMatchObject({
        status: "PENDING",
        record: { value: `qrypt=${saved.token}` },
      });
    },
  );

  it.each<[string, Partial<Row>]>([
    ["pendente no prazo", {}],
    [
      "pendente com posse comprovada",
      { ownershipVerifiedAt: new Date(), tokenExpiresAt: new Date(0) },
    ],
    [
      "ativo",
      {
        status: "ACTIVE",
        ownershipVerifiedAt: new Date(),
        tokenExpiresAt: new Date(0),
      },
    ],
    ["suspenso", { status: "SUSPENDED", tokenExpiresAt: new Date(0) }],
    [
      "reprovado por reputação",
      {
        status: "REJECTED",
        statusReason: "REPUTATION",
        tokenExpiresAt: new Date(0),
      },
    ],
  ])("não troca o token de um domínio %s", async (_, situation) => {
    const domain = await stored(situation);

    const response = await renewAs(domain.id);

    expect(response.status).toBe(409);
    expect((await errorOf(response)).code).toBe("TOKEN_NOT_RENEWABLE");
    expect(await row(domain.id)).toEqual(domain);
  });

  it("troca uma vez só quando dois pedidos chegam juntos", async () => {
    const domain = await stored({ tokenExpiresAt: yesterday() });

    const responses = await Promise.all([
      renewAs(domain.id),
      renewAs(domain.id),
    ]);

    const statuses = responses.map((response) => response.status);
    expect(statuses.sort()).toEqual([200, 409]);
    const winner = responses.find((response) => response.status === 200)!;
    const body = (await winner.json()) as Detail;
    expect(body.record!.value).toBe(`qrypt=${(await row(domain.id)).token}`);
  });

  it("trata o domínio de outra conta como inexistente", async () => {
    const foreign = await stored({ tokenExpiresAt: yesterday() }, bia);

    const response = await renewAs(foreign.id);

    expect(response.status).toBe(404);
    expect(await row(foreign.id)).toEqual(foreign);
  });

  it.each<[string, number, () => HeadersInit]>([
    ["sem sessão", 401, () => ({ origin: testEnv.APP_URL })],
    ["sem origem", 403, () => ({ cookie: ana.cookie })],
  ])("recusa um pedido %s", async (_, status, headers) => {
    const domain = await stored({ tokenExpiresAt: yesterday() });

    expect((await renewAs(domain.id, headers())).status).toBe(status);
    expect(await row(domain.id)).toEqual(domain);
  });
});
