import "server-only";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { DOMAIN_STATUSES, USER_STATUSES } from "../../states";
import { createdAt, instant, oneOf } from "./columns";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    displayName: text("display_name").notNull(),
    /** Algoritmo, parâmetros, sal e hash. A senha em si nunca é gravada. */
    passwordHash: text("password_hash").notNull(),
    status: text("status", { enum: USER_STATUSES }).notNull().default("ACTIVE"),
    sessionVersion: integer("session_version").notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_status_valid", oneOf(t.status, USER_STATUSES)),
  ],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: instant("expires_at").notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: instant("consumed_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("otp_codes_email_created_at").on(t.email, t.createdAt),
    index("otp_codes_expires_at").on(t.expiresAt),
    // Um código novo só entra depois que o anterior é marcado como consumido.
    uniqueIndex("otp_codes_one_open_per_email")
      .on(t.email)
      .where(sql`${t.consumedAt} is null`),
    check("otp_codes_attempts_positive", sql`${t.attempts} >= 0`),
  ],
);

export const domains = pgTable(
  "domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    hostname: text("hostname").notNull(),
    registrableDomain: text("registrable_domain").notNull(),
    status: text("status", { enum: DOMAIN_STATUSES })
      .notNull()
      .default("PENDING"),
    statusReason: text("status_reason"),
    token: text("token").notNull(),
    tokenExpiresAt: instant("token_expires_at").notNull(),
    ownershipVerifiedAt: instant("ownership_verified_at"),
    lastDnsCheckAt: instant("last_dns_check_at"),
    dnsFailureCount: integer("dns_failure_count").notNull().default(0),
    /** Permite contar no máximo uma falha por dia. */
    lastDnsFailureAt: instant("last_dns_failure_at"),
    lastReputationAt: instant("last_reputation_at"),
    /** Reserva por uma rotina; não indica que a auditoria aconteceu. */
    claimedAt: instant("claimed_at"),
    deletedAt: instant("deleted_at"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("domains_user_hostname_live")
      .on(t.userId, t.hostname)
      .where(sql`${t.deletedAt} is null`),
    // Alvo da chave que impede um código de apontar para domínio de outra conta.
    unique("domains_id_user_id").on(t.id, t.userId),
    index("domains_user_id").on(t.userId),
    index("domains_status_last_dns_check").on(t.status, t.lastDnsCheckAt),
    index("domains_status_last_reputation").on(t.status, t.lastReputationAt),
    check(
      "domains_hostname_normalized",
      sql`${t.hostname} = lower(${t.hostname}) and ${t.hostname} not like '%.'`,
    ),
    check("domains_status_valid", oneOf(t.status, DOMAIN_STATUSES)),
    check(
      "domains_active_requires_ownership",
      sql`${t.status} <> 'ACTIVE' or ${t.ownershipVerifiedAt} is not null`,
    ),
    check("domains_dns_failures_positive", sql`${t.dnsFailureCount} >= 0`),
  ],
);
