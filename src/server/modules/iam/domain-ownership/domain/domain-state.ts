import "server-only";
import type { DomainStatus, Verdict } from "@/server/shared/states";

export type DomainStatusReason = "TOKEN_EXPIRADO" | "REPUTACAO";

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
    status: "PENDENTE",
    statusReason: null,
    ownershipVerifiedAt: null,
    tokenExpiresAt,
  };
}

/** Só um domínio ativo permite emitir e redirecionar. */
export function isDomainUsable(status: DomainStatus): boolean {
  return status === "ATIVO";
}

const change = (
  state: DomainState,
  changes: Partial<DomainState>,
  revokeCodes = false,
): DomainTransition => ({ state: { ...state, ...changes }, revokeCodes });

/** Estados que aguardam posse e reputação para ficarem ativos. */
const awaitsApproval = ({ status }: DomainState) =>
  status === "PENDENTE" || status === "SUSPENSO";

function proveOwnership(state: DomainState, at: Date) {
  if (!awaitsApproval(state) || state.ownershipVerifiedAt) return null;
  // Pendente só comprova no prazo do token; suspenso já teve o token aceito.
  if (state.status === "PENDENTE" && at >= state.tokenExpiresAt) return null;
  return change(state, { ownershipVerifiedAt: at });
}

function loseOwnership(state: DomainState) {
  if (state.status === "ATIVO")
    return change(state, { status: "SUSPENSO", ownershipVerifiedAt: null });
  // Antes de ativar, perder o registro desfaz a comprovação.
  if (awaitsApproval(state) && state.ownershipVerifiedAt)
    return change(state, { ownershipVerifiedAt: null });
  return null;
}

function applyVerdict(state: DomainState, verdict: Verdict) {
  switch (verdict) {
    case "LIMPO":
      // É preciso ter a posse comprovada.
      return awaitsApproval(state) && state.ownershipVerifiedAt
        ? change(state, { status: "ATIVO", statusReason: null })
        : null;
    case "MALICIOSO":
      if (state.status === "REJEITADO") return null;
      return change(
        state,
        { status: "REJEITADO", statusReason: "REPUTACAO" },
        // Um domínio pendente nunca chegou a emitir códigos.
        state.status !== "PENDENTE",
      );
    case "INCONCLUSIVO":
      return null;
  }
}

function expireToken(state: DomainState, at: Date) {
  if (state.status !== "PENDENTE" || state.ownershipVerifiedAt) return null;
  if (at < state.tokenExpiresAt) return null;
  return change(state, {
    status: "REJEITADO",
    statusReason: "TOKEN_EXPIRADO",
  });
}

function renewToken(state: DomainState, tokenExpiresAt: Date) {
  // Reprovado por reputação não volta a ficar pendente.
  if (state.statusReason !== "TOKEN_EXPIRADO") return null;
  if (state.status !== "REJEITADO") return null;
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
