import "server-only";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { QR_CODE_STATUSES, TRUST_TYPES } from "../../states";
import { createdAt, instant, oneOf } from "./columns";
import { domains, users } from "./iam";

export const DOMAIN_SOURCES = ["TRANCO", "MANUAL"] as const;

export const qrCodes = pgTable(
  "qr_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    domainId: uuid("domain_id"),
    recognizedDomain: text("recognized_domain"),
    trustType: text("trust_type", { enum: TRUST_TYPES }).notNull(),
    name: text("name").notNull(),
    destinationUrl: text("destination_url").notNull(),
    status: text("status", { enum: QR_CODE_STATUSES })
      .notNull()
      .default("UNDER_REVIEW"),
    statusReason: text("status_reason"),
    keyVersion: integer("key_version"),
    issuedAt: instant("issued_at"),
    lastReputationAt: instant("last_reputation_at"),
    /** Reserva por uma rotina; não indica que a auditoria aconteceu. */
    claimedAt: instant("claimed_at"),
    deletedAt: instant("deleted_at"),
    createdAt: createdAt(),
  },
  (t) => [
    foreignKey({
      name: "qr_codes_domain_of_same_user",
      columns: [t.domainId, t.userId],
      foreignColumns: [domains.id, domains.userId],
    }),
    index("qr_codes_user_id_created_at").on(t.userId, t.createdAt),
    index("qr_codes_domain_id").on(t.domainId),
    index("qr_codes_recognized_domain").on(t.recognizedDomain),
    index("qr_codes_status_last_reputation").on(t.status, t.lastReputationAt),
    check("qr_codes_status_valid", oneOf(t.status, QR_CODE_STATUSES)),
    check("qr_codes_trust_type_valid", oneOf(t.trustType, TRUST_TYPES)),
    check(
      "qr_codes_target_matches_trust_type",
      sql`(${t.trustType} = 'VERIFIED_OWNERSHIP' and ${t.domainId} is not null and ${t.recognizedDomain} is null) or (${t.trustType} = 'RECOGNIZED_DOMAIN' and ${t.domainId} is null and ${t.recognizedDomain} is not null)`,
    ),
    check(
      "qr_codes_usable_requires_issuance",
      sql`${t.status} not in ('ACTIVE', 'PAUSED') or (${t.issuedAt} is not null and ${t.keyVersion} is not null)`,
    ),
  ],
);

export const recognizedLists = pgTable(
  "recognized_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trancoListId: text("tranco_list_id").notNull(),
    generatedAt: instant("generated_at").notNull(),
    /** A lista vigente é a ativada mais recentemente. */
    activatedAt: instant("activated_at"),
    stats: jsonb("stats").notNull(),
  },
  (t) => [index("recognized_lists_activated_at").on(t.activatedAt)],
);

export const recognizedDomains = pgTable(
  "recognized_domains",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => recognizedLists.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(),
    /** Nulo nas inclusões manuais. */
    rank: integer("rank"),
    source: text("source", { enum: DOMAIN_SOURCES }).notNull(),
    allowedHosts: text("allowed_hosts").array().notNull().default([]),
    blockedPaths: text("blocked_paths").array().notNull().default([]),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.domain] }),
    check(
      "recognized_domains_domain_normalized",
      sql`${t.domain} = lower(${t.domain}) and ${t.domain} not like '%.'`,
    ),
    check("recognized_domains_source_valid", oneOf(t.source, DOMAIN_SOURCES)),
  ],
);
