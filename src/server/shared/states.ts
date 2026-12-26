import "server-only";

export const USER_STATUSES = ["ATIVA", "BANIDA"] as const;
export const DOMAIN_STATUSES = [
  "PENDENTE",
  "ATIVO",
  "SUSPENSO",
  "REJEITADO",
] as const;
export const QR_CODE_STATUSES = [
  "EM_ANALISE",
  "ATIVO",
  "PAUSADO",
  "REVOGADO",
  "RECUSADO",
] as const;
export const TRUST_TYPES = ["POSSE_VERIFICADA", "DOMINIO_RECONHECIDO"] as const;
export const VERDICTS = ["LIMPO", "INCONCLUSIVO", "MALICIOSO"] as const;

export type UserStatus = (typeof USER_STATUSES)[number];
export type DomainStatus = (typeof DOMAIN_STATUSES)[number];
export type QrCodeStatus = (typeof QR_CODE_STATUSES)[number];
export type TrustType = (typeof TRUST_TYPES)[number];
export type Verdict = (typeof VERDICTS)[number];
