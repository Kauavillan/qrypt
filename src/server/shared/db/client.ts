import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { getEnv } from "../env";
import { createLogger, requestIdFrom } from "../logger";

/** Aceita qualquer driver de PostgreSQL, inclusive o usado nos testes. */
export type Database = PgDatabase<PgQueryResultHKT>;

let database: Database | undefined;

function createDatabase(): Database {
  const pool = new Pool({ connectionString: getEnv().DATABASE_URL });
  // Sem um ouvinte, a queda de uma conexão ociosa encerraria o processo.
  pool.on("error", (error: Error) => {
    createLogger(requestIdFrom(null)).error("database_pool_error", {
      message: error.message,
    });
  });
  return drizzle({ client: pool });
}

/** Conexão com pool e suporte a transações, criada no primeiro uso. */
export function getDb(): Database {
  database ??= createDatabase();
  return database;
}
