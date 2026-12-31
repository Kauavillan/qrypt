import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { systemClock, type Clock } from "@/server/shared/clock";
import { config } from "@/server/shared/config";
import { getEnv } from "@/server/shared/env";
import type { AccountSession } from "../accounts/account.service";

interface TokenOptions {
  clock?: Clock;
  secret?: string;
}

const ALGORITHM = "HS256";

const claimsSchema = z.object({
  sub: z.uuid(),
  sv: z.number().int().positive(),
});

const signingKey = (secret: string) => new TextEncoder().encode(secret);

/** JWT com a conta, a versão das sessões dela e o prazo de validade. */
export async function createSessionToken(
  { userId, sessionVersion }: AccountSession,
  { clock = systemClock, secret = getEnv().JWT_SECRET }: TokenOptions = {},
): Promise<string> {
  const issuedAt = Math.floor(clock.now().getTime() / 1000);
  return new SignJWT({ sv: sessionVersion })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + config.session.ttlMs / 1000)
    .sign(signingKey(secret));
}

/** Devolve o que o token afirma, se ele é autêntico e ainda está no prazo. */
export async function readSessionToken(
  token: string,
  { clock = systemClock, secret = getEnv().JWT_SECRET }: TokenOptions = {},
): Promise<AccountSession | undefined> {
  try {
    const { payload } = await jwtVerify(token, signingKey(secret), {
      algorithms: [ALGORITHM],
      currentDate: clock.now(),
      requiredClaims: ["sub", "sv", "iat", "exp"],
    });
    const claims = claimsSchema.parse(payload);
    return { userId: claims.sub, sessionVersion: claims.sv };
  } catch {
    // Falha de formato, assinatura ou prazo: não há sessão.
    return undefined;
  }
}
