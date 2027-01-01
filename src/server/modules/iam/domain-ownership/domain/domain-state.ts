import "server-only";
import type { DomainStatus, Verdict } from "@/server/shared/states";

export type DomainStatusReason = "TOKEN_EXPIRED" | "REPUTATION";

export interface DomainState {
  status: DomainStatus;
  statusReason: DomainStatusReason | null;
  /** Preenchido só enquanto a posse comprovada continua valendo. */
  ownershipVerifiedAt: Date | null;
  tokenExpiresAt: Date;
}

export type DomainEvent =
  /** O registro TXT com o token esperado foi encontrado. */
  | { type: "OWNERSHIP_PROVEN"; at: Date }
  /** A ausência do registro foi confirmada, já passada a tolerância. */
  | { type: "OWNERSHIP_LOST" }
  | { type: "REPUTATION_CHECKED"; verdict: Verdict }
  | { type: "TOKEN_EXPIRED"; at: Date }
  | { type: "TOKEN_RENEWED"; tokenExpiresAt: Date };

export interface DomainTransition {
  state: DomainState;
  /** Os QR codes do domínio devem ser revogados em definitivo. */
  revokeCodes: boolean;
}

export function registerDomain(tokenExpiresAt: Date): DomainState {
  return {
    status: "PENDING",
    statusReason: null,
    ownershipVerifiedAt: null,
    tokenExpiresAt,
  };
}

/** Só um domínio ativo permite emitir e redirecionar. */
export function isDomainUsable(status: DomainStatus): boolean {
  return status === "ACTIVE";
}

const change = (
  state: DomainState,
  changes: Partial<DomainState>,
  revokeCodes = false,
): DomainTransition => ({ state: { ...state, ...changes }, revokeCodes });

/** Estados que aguardam posse e reputação para ficarem ativos. */
const awaitsApproval = ({ status }: DomainState) =>
  status === "PENDING" || status === "SUSPENDED";

function proveOwnership(state: DomainState, at: Date) {
  if (!awaitsApproval(state) || state.ownershipVerifiedAt) return null;
  // Pendente só comprova no prazo do token; suspenso já teve o token aceito.
  if (state.status === "PENDING" && at >= state.tokenExpiresAt) return null;
  return change(state, { ownershipVerifiedAt: at });
}

function loseOwnership(state: DomainState) {
  if (state.status === "ACTIVE")
    return change(state, { status: "SUSPENDED", ownershipVerifiedAt: null });
  // Antes de ativar, perder o registro desfaz a comprovação.
  if (awaitsApproval(state) && state.ownershipVerifiedAt)
    return change(state, { ownershipVerifiedAt: null });
  return null;
}

function applyVerdict(state: DomainState, verdict: Verdict) {
  switch (verdict) {
    case "CLEAN":
      // É preciso ter a posse comprovada.
      return awaitsApproval(state) && state.ownershipVerifiedAt
        ? change(state, { status: "ACTIVE", statusReason: null })
        : null;
    case "MALICIOUS":
      if (state.status === "REJECTED") return null;
      return change(
        state,
        { status: "REJECTED", statusReason: "REPUTATION" },
        // Um domínio pendente nunca chegou a emitir códigos.
        state.status !== "PENDING",
      );
    case "INCONCLUSIVE":
      return null;
  }
}

function expireToken(state: DomainState, at: Date) {
  if (state.status !== "PENDING" || state.ownershipVerifiedAt) return null;
  if (at < state.tokenExpiresAt) return null;
  return change(state, {
    status: "REJECTED",
    statusReason: "TOKEN_EXPIRED",
  });
}

function renewToken(state: DomainState, tokenExpiresAt: Date) {
  // Reprovado por reputação não volta a ficar pendente.
  if (state.statusReason !== "TOKEN_EXPIRED") return null;
  if (state.status !== "REJECTED") return null;
  return change(state, registerDomain(tokenExpiresAt));
}

/**
 * Único lugar que decide o estado de um domínio. `null` quando o evento não
 * muda nada na situação atual.
 */
export function transitionDomain(
  state: DomainState,
  event: DomainEvent,
): DomainTransition | null {
  switch (event.type) {
    case "OWNERSHIP_PROVEN":
      return proveOwnership(state, event.at);
    case "OWNERSHIP_LOST":
      return loseOwnership(state);
    case "REPUTATION_CHECKED":
      return applyVerdict(state, event.verdict);
    case "TOKEN_EXPIRED":
      return expireToken(state, event.at);
    case "TOKEN_RENEWED":
      return renewToken(state, event.tokenExpiresAt);
  }
}

/**
 * O estado que vale agora: o prazo do token pode ter passado sem que isso
 * tenha sido gravado.
 */
export function currentState(state: DomainState, now: Date): DomainState {
  return transitionDomain(state, { type: "TOKEN_EXPIRED", at: now })?.state ?? state;
}
