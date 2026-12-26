import "server-only";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Database } from "./client";

/**
 * Banco dos testes de integração: um PostgreSQL em processo, vazio e com as
 * migrações aplicadas. Cada chamada cria um banco isolado.
 */
export async function createTestDatabase(): Promise<{
  db: Database;
  close: () => Promise<void>;
}> {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { db, close: () => client.close() };
}
