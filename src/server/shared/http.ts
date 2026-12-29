import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError, toErrorResponse } from "./errors";
import { createLogger, requestIdFrom, type Logger } from "./logger";
import { assertTrustedOrigin } from "./origin";

/**
 * Lê o corpo em JSON e o valida. Corpo ilegível ou fora do formato vira `400`
 * com a mensagem informada.
 */
export async function parseBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  message: string,
): Promise<z.output<Schema>> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;
  throw new AppError("INVALID_REQUEST", message);
}

type Handler<Context> = (
  request: Request,
  context: Context,
  logger: Logger,
) => Promise<Response>;

/**
 * Envolve uma rota da API: confere a origem, entrega um logger com o
 * identificador da requisição e traduz erros para o formato padrão.
 */
export function apiRoute<Context = unknown>(handler: Handler<Context>) {
  return async (request: Request, context: Context): Promise<Response> => {
    const logger = createLogger(
      requestIdFrom(request.headers.get("x-vercel-id")),
    );
    try {
      assertTrustedOrigin(request);
      return await handler(request, context, logger);
    } catch (error) {
      // Desvios do próprio Next (`redirect`, `notFound`) não são falhas.
      unstable_rethrow(error);
      return toErrorResponse(error, logger);
    }
  };
}
