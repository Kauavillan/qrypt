import "server-only";
import { and, desc, eq, gt, isNull, lt, lte, sql } from "drizzle-orm";
import { systemClock, type Clock } from "@/server/shared/clock";
import { config } from "@/server/shared/config";
import { getDb, type Database } from "@/server/shared/db/client";
import { otpCodes, users } from "@/server/shared/db/schema/iam";
import { getEnv } from "@/server/shared/env";
import { AppError } from "@/server/shared/errors";
import { enforceRateLimit } from "@/server/shared/rate-limit";
import type { EmailSender } from "./email-sender";
import { generateOtpCode, hashOtpCode, matchesOtpHash } from "./otp-code";
import { resendEmailSender } from "./resend-email-sender";

interface OtpOptions {
  db?: Database;
  clock?: Clock;
}

const recentlySent = (waitMs: number) =>
  new AppError(
    "CODE_RECENTLY_SENT",
    "Um e-mail foi enviado há pouco. Aguarde antes de pedir outro.",
    429,
    { "Retry-After": String(Math.ceil(waitMs / 1000)) },
  );

/** Um só erro para código errado, vencido, usado ou esgotado. */
export const invalidCode = () =>
  new AppError(
    "INVALID_CODE",
    "Código inválido ou vencido. Digite de novo ou peça um novo.",
  );

function defaultSender(): EmailSender {
  const { APP_URL, EMAIL_API_KEY, EMAIL_FROM } = getEnv();
  return resendEmailSender({
    apiKey: EMAIL_API_KEY,
    from: EMAIL_FROM,
    appUrl: APP_URL,
  });
}

/**
 * Desfaz um envio que falhou: o código que não saiu é apagado, para não segurar
 * o próximo pedido, e o anterior volta a valer, pois já está com a pessoa. Se o
 * novo chegou a ser usado, nada é reaberto.
 */
async function discardUnsentCode(
  db: Database,
  unsentId: string,
  previousId: string | undefined,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(otpCodes)
      .where(and(eq(otpCodes.id, unsentId), isNull(otpCodes.consumedAt)))
      .returning({ id: otpCodes.id });
    if (!removed || !previousId) return;
    await tx
      .update(otpCodes)
      .set({ consumedAt: null })
      .where(eq(otpCodes.id, previousId));
  });
}

/**
 * Começa um cadastro: grava um código novo, invalida o anterior e manda o
 * e-mail. Para quem já tem conta vai um aviso no lugar do código, e tudo o que
 * quem chamou consegue observar é igual nos dois casos.
 */
export async function requestOtp(
  email: string,
  {
    db = getDb(),
    clock = systemClock,
    sender = defaultSender(),
  }: OtpOptions & { sender?: EmailSender } = {},
): Promise<void> {
  const { ttlMs, resendIntervalMs } = config.otp;
  const now = clock.now();

  // O limite por hora usa janelas fixas, então o intervalo mínimo é conferido
  // pelo horário do último código.
  const [last] = await db
    .select({ createdAt: otpCodes.createdAt })
    .from(otpCodes)
    .where(eq(otpCodes.email, email))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);
  const wait = last
    ? last.createdAt.getTime() + resendIntervalMs - now.getTime()
    : 0;
  if (wait > 0) throw recentlySent(wait);
  await enforceRateLimit("otpRequest", email, { db, clock });
  const [account] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));

  const code = generateOtpCode();
  const codeHash = hashOtpCode(email, code, getEnv().OTP_HMAC_SECRET);
  const { created, closed } = await db.transaction(async (tx) => {
    // Um código gravado agora por outro pedido é recente demais para ser
    // fechado aqui: ele segue aberto, e o índice único recusa este.
    const [closed] = await tx
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(
        and(
          eq(otpCodes.email, email),
          isNull(otpCodes.consumedAt),
          lte(otpCodes.createdAt, new Date(now.getTime() - resendIntervalMs)),
        ),
      )
      .returning({ id: otpCodes.id });
    const [created] = await tx
      .insert(otpCodes)
      .values({
        email,
        codeHash,
        expiresAt: new Date(now.getTime() + ttlMs),
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning({ id: otpCodes.id });
    return { created, closed };
  });
  if (!created) throw recentlySent(resendIntervalMs);

  try {
    if (account) await sender.sendAccountExists(email);
    else await sender.sendOtp(email, code);
  } catch (cause) {
    await discardUnsentCode(db, created.id, closed?.id);
    throw new AppError(
      "EMAIL_UNAVAILABLE",
      "Não foi possível enviar o e-mail. Tente novamente.",
      503,
      {},
      { cause },
    );
  }
}

/**
 * Confere o código e devolve o registro dele, ainda aberto: quem vai usá-lo é
 * que o consome.
 */
export async function checkOtp(
  email: string,
  code: string,
  { db = getDb(), clock = systemClock }: OtpOptions = {},
): Promise<string> {
  await enforceRateLimit("otpVerify", email, { db, clock });
  const now = clock.now();

  // A tentativa é contada antes da comparação, em uma só instrução: palpites
  // simultâneos não passam do limite.
  const [open] = await db
    .update(otpCodes)
    .set({ attempts: sql`${otpCodes.attempts} + 1` })
    .where(
      and(
        eq(otpCodes.email, email),
        isNull(otpCodes.consumedAt),
        gt(otpCodes.expiresAt, now),
        lt(otpCodes.attempts, config.otp.maxAttempts),
      ),
    )
    .returning({ id: otpCodes.id, codeHash: otpCodes.codeHash });
  const hash = hashOtpCode(email, code, getEnv().OTP_HMAC_SECRET);
  if (!open || !matchesOtpHash(open.codeHash, hash)) throw invalidCode();
  return open.id;
}
