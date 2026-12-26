/**
 * Ambiente dos testes. Sobrepõe o da máquina e o do build: nenhum valor dá
 * acesso a um serviço real, e o banco aponta para um endereço que não responde.
 */
const UNREACHABLE_DATABASE = "postgresql://test:test@127.0.0.1:1/qrypt_test";

export const testEnv = {
  DATABASE_URL: UNREACHABLE_DATABASE,
  DATABASE_URL_UNPOOLED: UNREACHABLE_DATABASE,
  APP_URL: "http://localhost:3100",
  VERIFIER_URL: "http://localhost:3100",
  JWT_SECRET: "test-jwt-secret-0000000000000000",
  OTP_HMAC_SECRET: "test-otp-secret-0000000000000000",
  QR_SIGNING_KEYS: JSON.stringify({ "1": "test-qr-signing-key-000000000000" }),
  QR_SIGNING_ACTIVE_VERSION: "1",
  VIRUSTOTAL_API_KEY: "test-virustotal-key",
  EMAIL_API_KEY: "test-email-key",
  EMAIL_FROM: "QRypt <teste@exemplo.com.br>",
  CRON_SECRET: "test-cron-secret-000000000000000",
  PROOF_ACCESS_KEY: "test-proof-access-key",
};
