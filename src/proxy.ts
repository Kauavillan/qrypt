import { NextResponse, type NextRequest } from "next/server";
import { toErrorResponse } from "@/server/shared/errors";
import { createLogger, requestIdFrom } from "@/server/shared/logger";
import { assertTrustedOrigin } from "@/server/shared/origin";

/**
 * Passa por todas as páginas, ações e rotas: nenhuma alteração de dados chega
 * ao código da aplicação vinda de outro site.
 */
export function proxy(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
  } catch (error) {
    const logger = createLogger(
      requestIdFrom(request.headers.get("x-vercel-id")),
    );
    const origin = request.headers.get("origin");
    logger.warn("origin_rejected", {
      method: request.method,
      path: request.nextUrl.pathname,
      // Só o host, para identificar um `APP_URL` configurado errado.
      originHost: origin && URL.canParse(origin) ? new URL(origin).host : origin,
    });
    return toErrorResponse(error, logger);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static/).*)"] };
