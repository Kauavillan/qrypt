import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { systemClock, type Clock } from "./clock";
import { config } from "./config";
import { getDb, type Database } from "./db/client";
import { rateLimits } from "./db/schema/shared";
import { AppError } from "./errors";

export type RateLimitedAction = keyof typeof config.rateLimits;

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

interface RateLimitOptions {
  db?: Database;
  clock?: Clock;
}

/**
 * Conta uma ação sobre um alvo e diz se ela cabe na janela atual. O contador
 * fica no banco, então vale para todas as instâncias da função. Se o banco
 * falhar, o erro sobe e a ação não acontece.
 */
export async function consumeRateLimit(
  action: RateLimitedAction,
  target: string,
  { db = getDb(), clock = systemClock }: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const { limit, windowMs } = config.rateLimits[action];
  const now = clock.now().getTime();
  const windowStart = new Date(now - (now % windowMs));
  const expiresAt = new Date(windowStart.getTime() + windowMs);
  // Maiúsculas não criam outra cota: o banco trata o mesmo UUID, e-mail ou
  // domínio como um só. O hash evita guardar o e-mail e fixa o tamanho.
  const digest = createHash("sha256")
    .update(target.trim().toLowerCase())
    .digest("base64url");
  const key = `${action}:${digest}`;

  // Uma só instrução: duas chamadas simultâneas nunca leem o mesmo valor.
  // Com a janela cheia, nada é gravado e nenhuma linha volta.
  const counted = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1, expiresAt })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
      setWhere: lt(rateLimits.count, limit),
    })
    .returning({ count: rateLimits.count });

  if (counted.length > 0) return { allowed: true };
  const retryAfterSeconds = Math.ceil((expiresAt.getTime() - now) / 1000);
  return { allowed: false, retryAfterSeconds };
}

/** Como `consumeRateLimit`, mas lança o erro 429 quando a janela está cheia. */
export async function enforceRateLimit(
  action: RateLimitedAction,
  target: string,
  options?: RateLimitOptions,
): Promise<void> {
  const result = await consumeRateLimit(action, target, options);
  if (result.allowed) return;
  throw new AppError(
    "RATE_LIMITED",
    "Muitas tentativas. Aguarde um pouco e tente de novo.",
    429,
    { "Retry-After": String(result.retryAfterSeconds) },
  );
}
