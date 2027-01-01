import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/shared/db/client";
import { domains } from "@/server/shared/db/schema/iam";
import type { DomainRecord, DomainRepository } from "../application/ports";
import type { DomainStatusReason } from "../domain/domain-state";

const COLUMNS = {
  id: domains.id,
  userId: domains.userId,
  hostname: domains.hostname,
  status: domains.status,
  statusReason: domains.statusReason,
  token: domains.token,
  tokenExpiresAt: domains.tokenExpiresAt,
  ownershipVerifiedAt: domains.ownershipVerifiedAt,
};

type Row = Omit<DomainRecord, "statusReason"> & { statusReason: string | null };

// A coluna é texto livre; só as transições de estado gravam nela.
const toRecord = (row: Row): DomainRecord => ({
  ...row,
  statusReason: row.statusReason as DomainStatusReason | null,
});

const live = isNull(domains.deletedAt);

export const domainRepository: DomainRepository = {
  async insert(domain) {
    // O único conflito possível é o hostname repetido na mesma conta.
    const [created] = await getDb()
      .insert(domains)
      .values(domain)
      .onConflictDoNothing()
      .returning(COLUMNS);
    return created && toRecord(created);
  },

  async listByUser(userId) {
    const found = await getDb()
      .select(COLUMNS)
      .from(domains)
      .where(and(eq(domains.userId, userId), live))
      .orderBy(desc(domains.createdAt), desc(domains.id));
    return found.map(toRecord);
  },

  async findById(id) {
    const [found] = await getDb()
      .select(COLUMNS)
      .from(domains)
      .where(and(eq(domains.id, id), live));
    return found && toRecord(found);
  },

  async renewToken(previous, next) {
    const [saved] = await getDb()
      .update(domains)
      .set({
        status: next.status,
        statusReason: next.statusReason,
        ownershipVerifiedAt: next.ownershipVerifiedAt,
        token: next.token,
        tokenExpiresAt: next.tokenExpiresAt,
        // As consultas anteriores eram do token antigo.
        lastDnsCheckAt: null,
        lastDnsFailureAt: null,
        dnsFailureCount: 0,
      })
      .where(
        and(
          eq(domains.id, previous.id),
          eq(domains.status, previous.status),
          previous.statusReason
            ? eq(domains.statusReason, previous.statusReason)
            : isNull(domains.statusReason),
          eq(domains.token, previous.token),
          isNull(domains.ownershipVerifiedAt),
          live,
        ),
      )
      .returning(COLUMNS);
    return saved && toRecord(saved);
  },
};
