import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection, NextRequest } from "next/server";
import { cache } from "react";
import { AppError } from "@/server/shared/errors";
import { SESSION_COOKIE } from "./session-cookie";
import { authenticate, type AuthenticatedUser } from "./session.service";

/** Para as rotas da API: sem uma sessão válida, responde `401`. */
export async function requireApiSession(
  request: Request,
): Promise<AuthenticatedUser> {
  const { cookies } = new NextRequest(request.url, {
    headers: request.headers,
  });
  const user = await authenticate(cookies.get(SESSION_COOKIE)?.value);
  if (user) return user;
  throw new AppError("UNAUTHENTICATED", "Entre para continuar.", 401);
}

/**
 * Para as páginas do painel: sem uma sessão válida, leva ao login. O layout não
 * é refeito a cada navegação, por isso cada página chama por conta própria.
 */
export const requireSession = cache(async (): Promise<AuthenticatedUser> => {
  // O prazo do token é conferido pelo relógio, que só vale durante um pedido
  // real: nada daqui em diante pode rodar numa pré-renderização.
  await connection();
  const store = await cookies();
  const user = await authenticate(store.get(SESSION_COOKIE)?.value);
  if (!user) redirect("/login");
  return user;
});
