import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { domains, users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { registerDomain } from "../domain/domain-state";
import { domainRepository } from "../infra/domain-repository";
import { renewDomainToken } from "./domains";
import type { DomainRepository } from "./ports";

const connection = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => connection.db }));

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  connection.db = db;
});
afterAll(() => close());

const clock = { now: () => new Date("2026-03-01T12:00:00.000Z") };

describe("troca de token concorrente", () => {
  it("avisa que o domínio mudou quando outra troca chega antes da gravação", async () => {
    const [user] = await db
      .insert(users)
      .values({ email: "ana@exemplo.com.br", displayName: "Ana", passwordHash: "hash" })
      .returning();
    const created = await domainRepository.insert({
      userId: user.id,
      hostname: "exemplo.com.br",
      registrableDomain: "exemplo.com.br",
      token: "token-lido",
      ...registerDomain(new Date("2026-02-01T12:00:00.000Z")),
    });
    // O outro pedido grava entre a leitura e a escrita deste.
    const repository: DomainRepository = {
      ...domainRepository,
      async findById(id) {
        const read = await domainRepository.findById(id);
        await db
          .update(domains)
          .set({ token: "token-do-outro-pedido" })
          .where(eq(domains.id, id));
        return read;
      },
    };

    await expect(
      renewDomainToken(user.id, created!.id, { repository, clock }),
    ).rejects.toMatchObject({ code: "DOMAIN_CHANGED", status: 409 });
    const [stored] = await db.select().from(domains);
    expect(stored.token).toBe("token-do-outro-pedido");
  });
});
