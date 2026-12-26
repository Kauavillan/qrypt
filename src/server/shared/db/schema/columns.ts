import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";

/** Data em UTC com milissegundos, a mesma precisão do `Date`. */
export const instant = (name: string) =>
  timestamp(name, { withTimezone: true, precision: 3 });

export const createdAt = () => instant("created_at").notNull().defaultNow();

/** Condição que limita uma coluna de texto aos valores informados. */
export function oneOf(column: AnyPgColumn, values: readonly string[]): SQL {
  // Os valores são constantes do código, e uma restrição não aceita parâmetros.
  const list = values.map((value) => `'${value}'`).join(", ");
  return sql`${column} in (${sql.raw(list)})`;
}
