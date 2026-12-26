import "server-only";
import { neon } from "@neondatabase/serverless";
import { readEnv } from "@/server/shared/env";

export type SaveOutcome =
  | { kind: "saved"; row: unknown }
  | { kind: "skipped"; reason: string }
  | { kind: "error"; reason: string };

// Tabela descartável da prova; o esquema definitivo (Drizzle) é da task 03.
async function connect(url: string) {
  const sql = neon(url);
  await sql`
    CREATE TABLE IF NOT EXISTS proof_checks (
      id bigserial PRIMARY KEY,
      hostname text NOT NULL,
      token text NOT NULL,
      doh_proven boolean NOT NULL,
      authoritative_found boolean NOT NULL,
      report jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  return sql;
}

const reasonOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function saveProof(input: {
  hostname: string;
  token: string;
  dohProven: boolean;
  authoritativeFound: boolean;
  report: unknown;
}): Promise<SaveOutcome> {
  const { DATABASE_URL } = readEnv();
  if (!DATABASE_URL)
    return { kind: "skipped", reason: "DATABASE_URL não configurada" };
  try {
    const sql = await connect(DATABASE_URL);
    const [row] = await sql`
      INSERT INTO proof_checks (hostname, token, doh_proven, authoritative_found, report)
      VALUES (${input.hostname}, ${input.token}, ${input.dohProven},
              ${input.authoritativeFound}, ${JSON.stringify(input.report)}::jsonb)
      RETURNING id, hostname, doh_proven, authoritative_found, created_at`;
    return { kind: "saved", row };
  } catch (error) {
    return { kind: "error", reason: reasonOf(error) };
  }
}

export async function listProofs(): Promise<
  { kind: "ok"; rows: unknown[] } | { kind: "error"; reason: string }
> {
  const { DATABASE_URL } = readEnv();
  if (!DATABASE_URL)
    return { kind: "error", reason: "DATABASE_URL não configurada" };
  try {
    const sql = await connect(DATABASE_URL);
    const rows = await sql`
      SELECT id, hostname, token, doh_proven, authoritative_found, created_at
      FROM proof_checks ORDER BY id DESC LIMIT 10`;
    return { kind: "ok", rows };
  } catch (error) {
    return { kind: "error", reason: reasonOf(error) };
  }
}
