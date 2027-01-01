import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { requireSession } from "./guards";
import { createSessionToken } from "./session-token";

// O que o Next forneceria durante o pedido de uma página.
const page = vi.hoisted(() => ({
  db: undefined as unknown,
  cookie: undefined as string | undefined,
  steps: [] as string[],
}));
vi.mock("@/server/shared/db/client", () => ({ getDb: () => page.db }));
vi.mock("next/headers", () => ({
  cookies: async () => {
    page.steps.push("cookies");
    return {
      get: (name: string) =>
        name === "qrypt_session" && page.cookie
          ? { name, value: page.cookie }
          : undefined,
    };
  },
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {
    page.steps.push("connection");
  },
}));

let db: Database;
let close: () => Promise<void>;
let userId: string;

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
  page.db = db;
});
beforeEach(async () => {
  await db.delete(users);
  const [account] = await db
    .insert(users)
    .values({
      email: "ana@exemplo.com.br",
      displayName: "Ana Souza",
      passwordHash: "hash",
    })
    .returning();
  userId = account.id;
  page.cookie = await createSessionToken({ userId, sessionVersion: 1 });
  page.steps = [];
});
afterAll(() => close());

const toLogin = { digest: expect.stringMatching(/^NEXT_REDIRECT;.*\/login;/) };

describe("página protegida", () => {
  it("reconhece quem entrou", async () => {
    await expect(requireSession()).resolves.toEqual({ userId });
  });

  it("espera um pedido real antes de ler o cookie e o relógio", async () => {
    await requireSession();

    expect(page.steps).toEqual(["connection", "cookies"]);
  });

  it("leva ao login quem não tem cookie", async () => {
    page.cookie = undefined;

    await expect(requireSession()).rejects.toMatchObject(toLogin);
  });

  it.each<[string, Partial<typeof users.$inferInsert>]>([
    ["a versão das sessões mudou", { sessionVersion: 2 }],
    ["a conta foi banida", { status: "BANNED" }],
  ])("leva ao login quando %s", async (_, change) => {
    await db.update(users).set(change);

    await expect(requireSession()).rejects.toMatchObject(toLogin);
  });
});
