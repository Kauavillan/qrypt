import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { domains, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { registerDomain } from "../domain/domain-state";
import { domainRepository } from "./domain-repository";

const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

let db: Database;
let close: () => Promise<void>;
let userId: string;

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
beforeEach(async () => {
  await db.delete(domains);
  await db.delete(users);
  const [user] = await db
    .insert(users)
    .values({ email: "ana@exemplo.com.br", displayName: "Ana", passwordHash: "hash" })
    .returning();
  userId = user.id;
});
afterAll(() => close());

const next = {
  ...registerDomain(new Date("2030-01-01T00:00:00.000Z")),
  token: "token-novo",
};

describe("troca de token", () => {
  async function read() {
    const record = await domainRepository.insert({
      userId,
      hostname: "exemplo.com.br",
      registrableDomain: "exemplo.com.br",
      token: "token-lido",
      ...registerDomain(new Date("2026-01-01T00:00:00.000Z")),
    });
    return record!;
  }

  const stored = async () => (await db.select().from(domains))[0];

  it("grava quando o domínio segue como foi lido", async () => {
    const record = await read();

    await expect(
      domainRepository.renewToken(record, next),
    ).resolves.toMatchObject({ token: "token-novo" });
  });

  it.each<[string, Partial<typeof domains.$inferInsert>]>([
    ["o token já foi trocado", { token: "token-de-outra-troca" }],
    ["o estado mudou", { status: "REJECTED", statusReason: "REPUTATION" }],
    ["a posse foi comprovada", { ownershipVerifiedAt: new Date() }],
    ["o domínio foi removido", { deletedAt: new Date() }],
  ])("não grava quando %s depois da leitura", async (_, change) => {
    const record = await read();
    await db.update(domains).set(change).where(eq(domains.id, record.id));
    const before = await stored();

    await expect(
      domainRepository.renewToken(record, next),
    ).resolves.toBeUndefined();
    expect(await stored()).toEqual(before);
  });

  it("não grava quando o motivo da rejeição muda depois da leitura", async () => {
    const { id } = await read();
    const reject = (statusReason: string) =>
      db
        .update(domains)
        .set({ status: "REJECTED", statusReason })
        .where(eq(domains.id, id));
    await reject("TOKEN_EXPIRED");
    const record = (await domainRepository.findById(id))!;
    await reject("REPUTATION");
    const before = await stored();

    await expect(
      domainRepository.renewToken(record, next),
    ).resolves.toBeUndefined();
    expect(await stored()).toEqual(before);
  });
});
