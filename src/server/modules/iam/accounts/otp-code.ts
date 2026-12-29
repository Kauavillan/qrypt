import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { config } from "@/server/shared/config";

/** Sorteio uniforme de um gerador criptográfico, com zeros à esquerda. */
export function generateOtpCode(): string {
  const { digits } = config.otp;
  return String(randomInt(10 ** digits)).padStart(digits, "0");
}

/**
 * Só este valor vai para o banco. O e-mail entra na conta para o hash de um
 * endereço não valer para outro.
 */
export function hashOtpCode(
  email: string,
  code: string,
  secret: string,
): string {
  return createHmac("sha256", secret)
    .update(`${email}\n${code}`)
    .digest("base64url");
}

export function matchesOtpHash(expected: string, actual: string): boolean {
  const [a, b] = [Buffer.from(expected), Buffer.from(actual)];
  return a.length === b.length && timingSafeEqual(a, b);
}
