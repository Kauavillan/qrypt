import "server-only";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Valores ajustáveis do sistema. Durações em milissegundos. */
export const config = {
  otp: {
    digits: 6,
    ttlMs: 10 * MINUTE,
    maxAttempts: 5,
    resendIntervalMs: MINUTE,
  },
  session: { ttlMs: 8 * HOUR },
  domainOwnership: {
    pendingTokenTtlMs: 7 * DAY,
    manualCheckIntervalMs: 30 * SECOND,
    /** Falhas em dias diferentes até a posse ser considerada perdida. */
    maxConsecutiveFailures: 3,
    dohTimeoutMs: 5 * SECOND,
  },
  reputation: {
    /** Motores que precisam apontar malicioso para rejeitar ou revogar. */
    maliciousThreshold: 2,
    quota: {
      perMinute: 4,
      perDay: 500,
      auditPerDay: 300,
      registrationAndIssuancePerDay: 200,
    },
  },
  destinationUrl: {
    maxLength: 2048,
    maxRedirects: 5,
    timeoutMs: 5 * SECOND,
  },
  qrImage: { errorCorrectionLevel: "M", marginModules: 4 },
  verification: {
    autoRedirectDelayMs: 5 * SECOND,
    auditFreshForMs: DAY,
    auditMaxAgeMs: 3 * DAY,
    revalidationTimeoutMs: 3 * SECOND,
  },
  recognizedDomains: { trancoTopSize: 10_000, monthsPresent: 6 },
  cron: { batchSize: 18 },
} as const;
