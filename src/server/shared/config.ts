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
  email: { timeoutMs: 10 * SECOND },
  account: { displayNameMaxLength: 120 },
  password: {
    minLength: 8,
    maxLength: 128,
    /** Parâmetros do scrypt. Com estes, cada cálculo usa 32 MiB. */
    scrypt: { cost: 2 ** 15, blockSize: 8, parallelization: 3 },
  },
  session: { ttlMs: 8 * HOUR },
  domainOwnership: {
    pendingTokenTtlMs: 7 * DAY,
    /** Falhas em dias diferentes até a posse ser considerada perdida. */
    maxConsecutiveFailures: 3,
    dohTimeoutMs: 5 * SECOND,
  },
  /**
   * Máximo de ações por janela fixa, alinhada ao relógio. O alvo é o recurso
   * (e-mail, usuário, domínio ou código), nunca quem está lendo.
   */
  rateLimits: {
    otpRequest: { limit: 5, windowMs: HOUR },
    otpVerify: { limit: 20, windowMs: HOUR },
    login: { limit: 10, windowMs: 15 * MINUTE },
    dnsCheck: { limit: 1, windowMs: 30 * SECOND },
    issuance: { limit: 20, windowMs: HOUR },
    verify: { limit: 120, windowMs: MINUTE },
    go: { limit: 120, windowMs: MINUTE },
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
