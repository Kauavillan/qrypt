import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { systemClock, type Clock } from "@/server/shared/clock";
import { getDb, type Database } from "@/server/shared/db/client";
import { otpCodes, users } from "@/server/shared/db/schema/iam";
import { AppError } from "@/server/shared/errors";
import { enforceRateLimit } from "@/server/shared/rate-limit";
import { checkOtp, invalidCode } from "./otp.service";
import { hashPassword, UNUSABLE_HASH, verifyPassword } from "./password";

interface AccountOptions {
  db?: Database;
  clock?: Clock;
}

/** O que a sessão precisa saber de uma conta. */
export interface AccountSession {
  userId: string;
  sessionVersion: number;
}

/**
 * Cria a conta de quem provou ter o e-mail. Nada sobre a pessoa é gravado antes
 * disso, e uma conta que já existe nunca é alterada.
 */
export async function createAccount(
  input: { name: string; email: string; password: string; code: string },
  { db = getDb(), clock = systemClock }: AccountOptions = {},
): Promise<AccountSession> {
  const { name, email, password, code } = input;
  const codeId = await checkOtp(email, code, { db, clock });
  // O hash é caro, por isso só é calculado para um código certo.
  const passwordHash = await hashPassword(password);
  const now = clock.now();

  const account = await db.transaction(async (tx) => {
    // Só consome o código quem o encontra ainda aberto.
    const [consumed] = await tx
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(and(eq(otpCodes.id, codeId), isNull(otpCodes.consumedAt)))
      .returning({ id: otpCodes.id });
    if (!consumed) return undefined;

    const [created] = await tx
      .insert(users)
      .values({ email, displayName: name, passwordHash, createdAt: now })
      .onConflictDoNothing({ target: users.email })
      .returning({ userId: users.id, sessionVersion: users.sessionVersion });
    return created;
  });

  // Quem já tem conta não recebe código; um palpite certo termina aqui.
  if (!account) throw invalidCode();
  return account;
}

/** Confere o e-mail e a senha. */
export async function signIn(
  { email, password }: { email: string; password: string },
  { db = getDb(), clock = systemClock }: AccountOptions = {},
): Promise<AccountSession> {
  await enforceRateLimit("login", email, { db, clock });
  const [account] = await db
    .select({
      userId: users.id,
      passwordHash: users.passwordHash,
      status: users.status,
      sessionVersion: users.sessionVersion,
    })
    .from(users)
    .where(eq(users.email, email));

  // O e-mail sem conta custa o mesmo cálculo, para o tempo de resposta não
  // revelar quais existem.
  const matches = await verifyPassword(
    password,
    account?.passwordHash ?? UNUSABLE_HASH,
  );
  if (!account || !matches) {
    throw new AppError(
      "INVALID_CREDENTIALS",
      "E-mail ou senha incorretos.",
      401,
    );
  }
  // Só quem sabe a senha descobre que a conta está bloqueada.
  if (account.status !== "ACTIVE") {
    throw new AppError(
      "ACCOUNT_BLOCKED",
      "Esta conta não pode acessar o sistema.",
      403,
    );
  }
  return { userId: account.userId, sessionVersion: account.sessionVersion };
}
