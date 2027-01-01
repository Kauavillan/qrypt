import "server-only";
import { eq } from "drizzle-orm";
import { systemClock, type Clock } from "@/server/shared/clock";
import { getDb, type Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema/iam";
import { readSessionToken } from "./session-token";

/** Quem está autenticado no pedido. */
export interface AuthenticatedUser {
  userId: string;
}

/**
 * Confere o token e a conta. A sessão só vale com a conta ativa e a mesma
 * versão de quando foi aberta, e sem um token autêntico o banco nem é consultado.
 */
export async function authenticate(
  token: string | undefined,
  { db, clock = systemClock }: { db?: Database; clock?: Clock } = {},
): Promise<AuthenticatedUser | undefined> {
  if (!token) return undefined;
  const session = await readSessionToken(token, { clock });
  if (!session) return undefined;

  const [account] = await (db ?? getDb())
    .select({ status: users.status, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, session.userId));
  if (account?.status !== "ACTIVE") return undefined;
  if (account.sessionVersion !== session.sessionVersion) return undefined;
  return { userId: session.userId };
}
