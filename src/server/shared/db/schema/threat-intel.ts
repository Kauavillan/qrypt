import "server-only";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { VERDICTS } from "../../states";
import { createdAt, instant, oneOf } from "./columns";

export const TARGET_TYPES = ["DOMAIN", "URL"] as const;
export const QUOTA_WINDOWS = ["MINUTE", "DAY"] as const;
/** O limite por minuto vale para tudo (`ALL`); o diário é reservado por uso. */
export const QUOTA_PURPOSES = [
  "ALL",
  "AUDIT",
  "REGISTRATION_ISSUANCE",
] as const;

export const reputationChecks = pgTable(
  "reputation_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    targetType: text("target_type", { enum: TARGET_TYPES }).notNull(),
    target: text("target").notNull(),
    analysisId: text("analysis_id"),
    /** Nulo enquanto a análise não termina. */
    verdict: text("verdict", { enum: VERDICTS }),
    maliciousCount: integer("malicious_count"),
    suspiciousCount: integer("suspicious_count"),
    checkedAt: instant("checked_at"),
    createdAt: createdAt(),
  },
  (t) => [
    index("reputation_checks_target").on(t.targetType, t.target, t.checkedAt),
    index("reputation_checks_pending")
      .on(t.createdAt)
      .where(sql`${t.verdict} is null`),
    check(
      "reputation_checks_target_type_valid",
      oneOf(t.targetType, TARGET_TYPES),
    ),
    check("reputation_checks_verdict_valid", oneOf(t.verdict, VERDICTS)),
    check(
      "reputation_checks_pending_or_done",
      sql`(${t.verdict} is null and ${t.analysisId} is not null) or (${t.verdict} is not null and ${t.checkedAt} is not null)`,
    ),
    check(
      "reputation_checks_counts_positive",
      sql`${t.maliciousCount} >= 0 and ${t.suspiciousCount} >= 0`,
    ),
  ],
);

export const apiQuota = pgTable(
  "api_quota",
  {
    provider: text("provider").notNull(),
    windowType: text("window_type", { enum: QUOTA_WINDOWS }).notNull(),
    windowStart: instant("window_start").notNull(),
    purpose: text("purpose", { enum: QUOTA_PURPOSES }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [
    primaryKey({
      columns: [t.provider, t.windowType, t.windowStart, t.purpose],
    }),
    check("api_quota_window_valid", oneOf(t.windowType, QUOTA_WINDOWS)),
    check("api_quota_purpose_valid", oneOf(t.purpose, QUOTA_PURPOSES)),
    check(
      "api_quota_purpose_matches_window",
      sql`(${t.windowType} = 'MINUTE') = (${t.purpose} = 'ALL')`,
    ),
    check("api_quota_count_positive", sql`${t.count} >= 0`),
  ],
);
