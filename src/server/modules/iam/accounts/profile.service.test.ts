import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema";
import { createTestDatabase } from "@/server/shared/db/testing";
import { getProfile, updateProfile } from "./profile.service";

let db: Database;
let close: () => Promise<void>;
let anaId: string;
let biaId: string;

async function insertAccount(email: string, displayName: string) {
  const [created] = await db
    .insert(users)
    .values({ email, displayName, passwordHash: "hash" })
    .returning({ id: users.id });
  return created.id;
}

const row = async (id: string) =>
  (await db.select().from(users).where(eq(users.id, id)))[0];

beforeAll(async () => {
  ({ db, close } = await createTestDatabase());
});
beforeEach(async () => {
  await db.delete(users);
  anaId = await insertAccount("ana@exemplo.com.br", "Ana Souza");
  biaId = await insertAccount("bia@exemplo.com.br", "Bia Lima");
});
afterAll(() => close());

describe("perfil do emissor", () => {
  it("devolve o nome e o e-mail da própria conta, e nada além", async () => {
    // A segunda conta inserida: uma consulta sem filtro devolveria a primeira.
    await expect(getProfile(biaId, { db })).resolves.toStrictEqual({
      displayName: "Bia Lima",
      email: "bia@exemplo.com.br",
    });
  });

  it("altera só o nome, e só da própria conta", async () => {
    const before = await row(anaId);
    const other = await row(biaId);

    const profile = await updateProfile(
      anaId,
      { displayName: "Padaria da Ana" },
      { db },
    );

    expect(profile).toStrictEqual({
      displayName: "Padaria da Ana",
      email: "ana@exemplo.com.br",
    });
    expect(await row(anaId)).toEqual({
      ...before,
      displayName: "Padaria da Ana",
    });
    expect(await row(biaId)).toEqual(other);
  });

  it("não encontra uma conta que não existe", async () => {
    const unknown = "3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11";
    const notFound = { code: "NOT_FOUND", status: 404 };

    await expect(getProfile(unknown, { db })).rejects.toMatchObject(notFound);
    await expect(
      updateProfile(unknown, { displayName: "Outro" }, { db }),
    ).rejects.toMatchObject(notFound);
  });
});
