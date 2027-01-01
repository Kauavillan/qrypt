import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testEnv } from "../../../../tests/test-env";
import {
  apiQuota,
  domains,
  otpCodes,
  qrCodes,
  rateLimits,
  recognizedDomains,
  recognizedLists,
  reputationChecks,
  users,
} from "./schema";
import type { Database } from "./client";
import { createTestDatabase } from "./testing";

let db: Database;
let close: () => Promise<void>;

const UNIQUE = "23505";
const FOREIGN_KEY = "23503";
const CHECK = "23514";

/** Confirma que o banco recusou a operação pela restrição esperada. */
async function rejects(
  operation: PromiseLike<unknown>,
  code: string,
  constraint: string,
) {
  await expect(Promise.resolve(operation)).rejects.toMatchObject({
    cause: { code, constraint },
  });
}

let ana = "";
let bia = "";
let anaDomain = "";

const domain = (userId: string, hostname: string) => ({
  userId,
  hostname,
  registrableDomain: hostname,
  token: "token",
  tokenExpiresAt: new Date("2030-01-01T00:00:00Z"),
});

const qrCode = (overrides: Partial<typeof qrCodes.$inferInsert> = {}) => ({
  userId: ana,
  domainId: anaDomain,
  trustType: "VERIFIED_OWNERSHIP" as const,
  name: "cardápio",
  destinationUrl: "https://exemplo.com.br/",
  ...overrides,
});

const user = (email: string) => ({
  email,
  displayName: "Ana",
  passwordHash: "nenhum",
});

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  const [first, second] = await db
    .insert(users)
    .values([user("ana@exemplo.com"), user("bia@exemplo.com")])
    .returning();
  ana = first.id;
  bia = second.id;
  const [row] = await db
    .insert(domains)
    .values(domain(ana, "exemplo.com.br"))
    .returning();
  anaDomain = row.id;
});

afterAll(() => close());

describe("ambiente", () => {
  it("não enxerga o banco real", () => {
    expect(process.env.DATABASE_URL).toBe(testEnv.DATABASE_URL);
  });
});

describe("contas", () => {
  it("recusa e-mail repetido", async () => {
    await rejects(
      db.insert(users).values(user("ana@exemplo.com")),
      UNIQUE,
      "users_email_unique",
    );
  });

  it("recusa e-mail com maiúsculas, que duplicaria a conta", async () => {
    await rejects(
      db.insert(users).values(user("Ana@exemplo.com")),
      CHECK,
      "users_email_lowercase",
    );
  });
});

describe("códigos de acesso", () => {
  it("mantém um único código aberto por e-mail", async () => {
    const code = {
      email: "ana@exemplo.com",
      codeHash: "hash",
      expiresAt: new Date("2030-01-01T00:00:00Z"),
    };
    await db.insert(otpCodes).values(code);
    await rejects(
      db.insert(otpCodes).values(code),
      UNIQUE,
      "otp_codes_one_open_per_email",
    );
    await db.update(otpCodes).set({ consumedAt: new Date() });
    await db.insert(otpCodes).values(code);
  });
});

describe("domínios", () => {
  it("recusa o mesmo hostname duas vezes na conta", async () => {
    await rejects(
      db.insert(domains).values(domain(ana, "exemplo.com.br")),
      UNIQUE,
      "domains_user_hostname_live",
    );
  });

  it("aceita o mesmo hostname em outra conta", async () => {
    await db.insert(domains).values(domain(bia, "exemplo.com.br"));
  });

  it("permite cadastrar de novo depois da remoção", async () => {
    await db
      .insert(domains)
      .values({ ...domain(ana, "antigo.com.br"), deletedAt: new Date() });
    await db.insert(domains).values(domain(ana, "antigo.com.br"));
  });

  it.each(["Exemplo.com.br", "exemplo.com.br."])(
    "recusa %s, que duplicaria o cadastro",
    async (hostname) => {
      await rejects(
        db.insert(domains).values(domain(ana, hostname)),
        CHECK,
        "domains_hostname_normalized",
      );
    },
  );

  it("recusa domínio ativo sem posse comprovada", async () => {
    await rejects(
      db
        .insert(domains)
        .values({ ...domain(ana, "novo.com.br"), status: "ACTIVE" }),
      CHECK,
      "domains_active_requires_ownership",
    );
  });
});

describe("códigos", () => {
  it("aceita um código de cada tipo de confiança", async () => {
    await db.insert(qrCodes).values([
      qrCode(),
      qrCode({
        domainId: null,
        recognizedDomain: "microsoft.com",
        trustType: "RECOGNIZED_DOMAIN",
      }),
    ]);
  });

  it.each([
    ["os dois alvos", { recognizedDomain: "microsoft.com" }],
    ["nenhum alvo", { domainId: null }],
    ["tipo trocado", { trustType: "RECOGNIZED_DOMAIN" as const }],
  ])("recusa código com %s", async (_, overrides) => {
    await rejects(
      db.insert(qrCodes).values(qrCode(overrides)),
      CHECK,
      "qr_codes_target_matches_trust_type",
    );
  });

  it("recusa código apontando para domínio de outra conta", async () => {
    await rejects(
      db.insert(qrCodes).values(qrCode({ userId: bia })),
      FOREIGN_KEY,
      "qr_codes_domain_of_same_user",
    );
  });

  it("recusa código ativo sem emissão", async () => {
    await rejects(
      db.insert(qrCodes).values(qrCode({ status: "ACTIVE" })),
      CHECK,
      "qr_codes_usable_requires_issuance",
    );
  });

  it("devolve a data de emissão com a precisão assinada", async () => {
    const issuedAt = new Date("2026-12-26T12:34:56.789Z");
    const [row] = await db
      .insert(qrCodes)
      .values(qrCode({ status: "ACTIVE", issuedAt, keyVersion: 1 }))
      .returning();
    expect(row.issuedAt).toEqual(issuedAt);
  });

  it("recusa estado desconhecido", async () => {
    await rejects(
      db.insert(qrCodes).values(qrCode({ status: "LIBERADO" as "ACTIVE" })),
      CHECK,
      "qr_codes_status_valid",
    );
  });
});

describe("reputação e limites", () => {
  it("recusa análise sem veredito e sem identificador", async () => {
    await rejects(
      db
        .insert(reputationChecks)
        .values({ targetType: "DOMAIN", target: "exemplo.com.br" }),
      CHECK,
      "reputation_checks_pending_or_done",
    );
  });

  it("separa a cota diária por finalidade", async () => {
    const day = {
      provider: "virustotal",
      windowType: "DAY" as const,
      windowStart: new Date("2026-12-26T00:00:00Z"),
    };
    await db.insert(apiQuota).values([
      { ...day, purpose: "AUDIT" },
      { ...day, purpose: "REGISTRATION_ISSUANCE" },
    ]);
    await rejects(
      db.insert(apiQuota).values({ ...day, purpose: "AUDIT" }),
      UNIQUE,
      "api_quota_provider_window_type_window_start_purpose_pk",
    );
    await rejects(
      db.insert(apiQuota).values({ ...day, purpose: "ALL" }),
      CHECK,
      "api_quota_purpose_matches_window",
    );
  });

  it("mantém um contador por chave e janela", async () => {
    const window = {
      key: "dns-check:domain",
      windowStart: new Date("2026-12-26T00:00:00Z"),
      expiresAt: new Date("2026-12-26T00:01:00Z"),
    };
    await db.insert(rateLimits).values(window);
    await rejects(
      db.insert(rateLimits).values(window),
      UNIQUE,
      "rate_limits_key_window_start_pk",
    );
  });

  it("recusa domínio repetido na mesma lista reconhecida", async () => {
    const [list] = await db
      .insert(recognizedLists)
      .values({ trancoListId: "X", generatedAt: new Date(), stats: {} })
      .returning();
    const entry = {
      listId: list.id,
      domain: "microsoft.com",
      source: "TRANCO" as const,
    };
    await db.insert(recognizedDomains).values(entry);
    await rejects(
      db.insert(recognizedDomains).values(entry),
      UNIQUE,
      "recognized_domains_list_id_domain_pk",
    );
  });
});
