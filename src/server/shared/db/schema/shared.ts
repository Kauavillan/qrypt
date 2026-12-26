import "server-only";
import { sql } from "drizzle-orm";
import {
  bigserial,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";
import { createdAt, instant } from "./columns";

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id").notNull(),
    metadata: jsonb("metadata"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_log_entity").on(t.entity, t.entityId, t.createdAt)],
);

/** Contadores do limite de requisições, um por chave e janela de tempo. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    /** Ação e alvo, como um usuário ou um código. Nunca identifica o leitor. */
    key: text("key").notNull(),
    windowStart: instant("window_start").notNull(),
    count: integer("count").notNull().default(0),
    expiresAt: instant("expires_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.key, t.windowStart] }),
    index("rate_limits_expires_at").on(t.expiresAt),
    check("rate_limits_count_positive", sql`${t.count} >= 0`),
  ],
);
