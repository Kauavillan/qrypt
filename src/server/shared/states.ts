import "server-only";

export const USER_STATUSES = ["ACTIVE", "BANNED"] as const;
export const DOMAIN_STATUSES = [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
  "REJECTED",
] as const;
export const QR_CODE_STATUSES = [
  "UNDER_REVIEW",
  "ACTIVE",
  "PAUSED",
  "REVOKED",
  "REFUSED",
] as const;
export const TRUST_TYPES = ["VERIFIED_OWNERSHIP", "RECOGNIZED_DOMAIN"] as const;
export const VERDICTS = ["CLEAN", "INCONCLUSIVE", "MALICIOUS"] as const;

export type UserStatus = (typeof USER_STATUSES)[number];
export type DomainStatus = (typeof DOMAIN_STATUSES)[number];
export type QrCodeStatus = (typeof QR_CODE_STATUSES)[number];
export type TrustType = (typeof TRUST_TYPES)[number];
export type Verdict = (typeof VERDICTS)[number];
