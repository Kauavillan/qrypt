import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { config } from "@/server/shared/config";
import type { Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { createSessionToken } from "./session-token";
import { authenticate } from "./session.service";

const START = Date.parse("2030-01-01T12:00:00Z");

let db: Database;
let close: () => Promise<void>;
let now: number;
const clock = { now: () => new Date(now) };

beforeAll(async () => ({ db, close } = await createTestDatabase()));
beforeEach(async () => {
  now = START;
  await db.delete(users);
});
afterAll(() => close());

async function insertAccount() {
  const [account] = await db
    .insert(users)
    .values({
      email: "ana@exemplo.com.br",
      displayName: "Ana Souza",
      passwordHash: "hash",
    })
    .returning();
  return account;
}

const issue = (account: { id: string; sessionVersion: number }) =>
  createSessionToken(
    { userId: account.id, sessionVersion: account.sessionVersion },
    { clock },
  );
const check = (token: string | undefined) =>
  authenticate(token, { db, clock });

describe("sessão", () => {
  it("reconhece quem tem um token válido de uma conta ativa", async () => {
    const account = await insertAccount();

    expect(await check(await issue(account))).toEqual({ userId: account.id });
  });

  it("encerra todas as sessões quando a versão da conta aumenta", async () => {
    const account = await insertAccount();
    const phone = await issue(account);
    now += 60_000;
    const laptop = await issue(account);

    const [updated] = await db
      .update(users)
      .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
      .where(eq(users.id, account.id))
      .returning();

    expect(await check(phone)).toBeUndefined();
    expect(await check(laptop)).toBeUndefined();
    expect(await check(await issue(updated))).toEqual({ userId: account.id });
  });

  it("recusa a conta banida, mesmo com o token válido", async () => {
    const account = await insertAccount();
    const token = await issue(account);

    await db.update(users).set({ status: "BANNED" });

    expect(await check(token)).toBeUndefined();
  });

  it("recusa a conta que não existe mais", async () => {
    const token = await issue(await insertAccount());

    await db.delete(users);

    expect(await check(token)).toBeUndefined();
  });

  it("recusa o token vencido", async () => {
    const token = await issue(await insertAccount());

    now += config.session.ttlMs;

    expect(await check(token)).toBeUndefined();
  });

  it.each([undefined, "", "a.b.c"])(
    "não consulta o banco sem um token válido (%j)",
    async (token) => {
      // Qualquer consulta neste objeto lançaria um erro.
      const unreachable = {} as Database;

      await expect(
        authenticate(token, { db: unreachable, clock }),
      ).resolves.toBeUndefined();
    },
  );
});
