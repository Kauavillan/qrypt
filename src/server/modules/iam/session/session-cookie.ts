import "server-only";
import type { NextResponse } from "next/server";
import { config } from "@/server/shared/config";
import type { AccountSession } from "../accounts/account.service";
import { createSessionToken } from "./session-token";

export const SESSION_COOKIE = "qrypt_session";

/** Fora do alcance de scripts e dos pedidos disparados por outros sites. */
const ATTRIBUTES = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
} as const;

/** Abre a sessão no navegador, com o mesmo prazo do token. */
export async function setSessionCookie(
  response: NextResponse,
  session: AccountSession,
): Promise<void> {
  response.cookies.set(SESSION_COOKIE, await createSessionToken(session), {
    ...ATTRIBUTES,
    maxAge: config.session.ttlMs / 1000,
  });
}

/** Apaga o cookie. O token em si continua válido até vencer. */
export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", { ...ATTRIBUTES, maxAge: 0 });
}
