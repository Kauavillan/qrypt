import { describe, expect, it } from "vitest";
import {
  DOMAIN_STATUSES,
  type DomainStatus,
  type Verdict,
} from "@/server/shared/states";
import {
  currentState,
  isDomainUsable,
  registerDomain,
  transitionDomain,
  type DomainEvent,
  type DomainState,
} from "./domain-state";

const proofAt = new Date("2026-03-02T12:00:00.000Z");
const deadline = new Date("2026-03-08T12:00:00.000Z");
const justBefore = new Date(deadline.getTime() - 1);
const newDeadline = new Date("2026-03-20T12:00:00.000Z");

const pending: DomainState = {
  status: "PENDING",
  statusReason: null,
  ownershipVerifiedAt: null,
  tokenExpiresAt: deadline,
};

/** Todas as situações em que um domínio pode estar. */
const situations = {
  pending,
  pendingProven: { ...pending, ownershipVerifiedAt: proofAt },
  active: { ...pending, status: "ACTIVE", ownershipVerifiedAt: proofAt },
  suspended: { ...pending, status: "SUSPENDED" },
  suspendedProven: {
    ...pending,
    status: "SUSPENDED",
    ownershipVerifiedAt: proofAt,
  },
  expired: {
    ...pending,
    status: "REJECTED",
    statusReason: "TOKEN_EXPIRED",
  },
  malicious: {
    ...pending,
    status: "REJECTED",
    statusReason: "REPUTATION",
    ownershipVerifiedAt: proofAt,
  },
} satisfies Record<string, DomainState>;

const reputation = (verdict: Verdict): DomainEvent => ({
  type: "REPUTATION_CHECKED",
  verdict,
});

const events = {
  provenInTime: { type: "OWNERSHIP_PROVEN", at: justBefore },
  provenLate: { type: "OWNERSHIP_PROVEN", at: deadline },
  lost: { type: "OWNERSHIP_LOST" },
  clean: reputation("CLEAN"),
  inconclusive: reputation("INCONCLUSIVE"),
  malicious: reputation("MALICIOUS"),
  expiryTooEarly: { type: "TOKEN_EXPIRED", at: justBefore },
  expiry: { type: "TOKEN_EXPIRED", at: deadline },
  renewal: { type: "TOKEN_RENEWED", tokenExpiresAt: newDeadline },
} satisfies Record<string, DomainEvent>;

type Situation = keyof typeof situations;
type Event = keyof typeof events;

interface Allowed {
  from: Situation;
  on: Event;
  changes: Partial<DomainState>;
  revokeCodes?: boolean;
}

const rejectedByReputation = {
  status: "REJECTED",
  statusReason: "REPUTATION",
} as const;

/** Lista completa: o que não está aqui é proibido. */
const allowed: Allowed[] = [
  {
    from: "pending",
    on: "provenInTime",
    changes: { ownershipVerifiedAt: justBefore },
  },
  { from: "pending", on: "malicious", changes: rejectedByReputation },
  {
    from: "pending",
    on: "expiry",
    changes: { status: "REJECTED", statusReason: "TOKEN_EXPIRED" },
  },
  { from: "pendingProven", on: "clean", changes: { status: "ACTIVE" } },
  {
    from: "pendingProven",
    on: "lost",
    changes: { ownershipVerifiedAt: null },
  },
  { from: "pendingProven", on: "malicious", changes: rejectedByReputation },
  {
    from: "active",
    on: "lost",
    changes: { status: "SUSPENDED", ownershipVerifiedAt: null },
  },
  {
    from: "active",
    on: "malicious",
    changes: rejectedByReputation,
    revokeCodes: true,
  },
  {
    from: "suspended",
    on: "provenInTime",
    changes: { ownershipVerifiedAt: justBefore },
  },
  // Suspenso não tem prazo: o token já foi aceito.
  {
    from: "suspended",
    on: "provenLate",
    changes: { ownershipVerifiedAt: deadline },
  },
  {
    from: "suspended",
    on: "malicious",
    changes: rejectedByReputation,
    revokeCodes: true,
  },
  { from: "suspendedProven", on: "clean", changes: { status: "ACTIVE" } },
  {
    from: "suspendedProven",
    on: "lost",
    changes: { ownershipVerifiedAt: null },
  },
  {
    from: "suspendedProven",
    on: "malicious",
    changes: rejectedByReputation,
    revokeCodes: true,
  },
  {
    from: "expired",
    on: "renewal",
    changes: {
      status: "PENDING",
      statusReason: null,
      tokenExpiresAt: newDeadline,
    },
  },
];

const forbidden = (Object.keys(situations) as Situation[]).flatMap((from) =>
  (Object.keys(events) as Event[])
    .filter((on) => !allowed.some((t) => t.from === from && t.on === on))
    .map((on) => ({ from, on })),
);

describe("estados do domínio", () => {
  it("começa pendente e sem posse comprovada", () => {
    expect(registerDomain(deadline)).toEqual(pending);
  });

  it.each(allowed)(
    "$from muda com $on",
    ({ from, on, changes, revokeCodes = false }) => {
      expect(transitionDomain(situations[from], events[on])).toEqual({
        state: { ...situations[from], ...changes },
        revokeCodes,
      });
    },
  );

  it.each(forbidden)("$from não muda com $on", ({ from, on }) => {
    expect(transitionDomain(situations[from], events[on])).toBeNull();
  });

  it("não altera o estado recebido", () => {
    const state = Object.freeze({ ...situations.active });
    transitionDomain(state, events.lost);
    expect(state).toEqual(situations.active);
  });

  it.each<[Situation, DomainStatus]>([
    ["active", "SUSPENDED"],
    ["pendingProven", "PENDING"],
  ])("não ativa %s com uma posse que se perdeu", (from, status) => {
    const after = [
      events.lost,
      events.provenInTime,
      events.inconclusive,
      events.lost,
      events.clean,
    ].reduce<DomainState>(
      (state, event) => transitionDomain(state, event)?.state ?? state,
      situations[from],
    );
    expect(after).toMatchObject({ status, ownershipVerifiedAt: null });
  });

  it("mostra como rejeitado o pendente cujo token já venceu", () => {
    expect(currentState(situations.pending, deadline)).toMatchObject({
      status: "REJECTED",
      statusReason: "TOKEN_EXPIRED",
    });
  });

  it.each<[Situation, Date]>([
    ["pending", justBefore],
    ["pendingProven", newDeadline],
    ["active", newDeadline],
    ["suspended", newDeadline],
    ["malicious", newDeadline],
  ])("não muda %s só porque o tempo passou", (from, now) => {
    expect(currentState(situations[from], now)).toEqual(situations[from]);
  });

  it("só permite usar o domínio ativo", () => {
    expect(DOMAIN_STATUSES.filter(isDomainUsable)).toEqual(["ACTIVE"]);
  });
});
