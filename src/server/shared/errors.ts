import "server-only";
import { describeError, type Logger } from "./logger";

/** Erro previsto, cujo código e mensagem podem ser mostrados a quem chamou. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number = 400,
    readonly headers: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "AppError";
  }
}

function errorBody(
  code: string,
  message: string,
  status: number,
  headers: Readonly<Record<string, string>> = {},
): Response {
  return Response.json(
    { error: { code, message } },
    { status, headers: { ...headers, "Cache-Control": "no-store" } },
  );
}

/** Erros não previstos viram 500, sem expor detalhes na resposta. */
export function toErrorResponse(error: unknown, logger: Logger): Response {
  if (error instanceof AppError) {
    const { code, message, status, headers } = error;
    return errorBody(code, message, status, headers);
  }

  logger.error("unexpected_error", {
    name: error instanceof Error ? error.name : typeof error,
    detail: describeError(error),
  });
  return errorBody(
    "INTERNAL_ERROR",
    "Não foi possível concluir a operação.",
    500,
  );
}
