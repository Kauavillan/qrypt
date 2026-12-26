import "server-only";
import type { Logger } from "./logger";

/** Erro previsto, cujo código e mensagem podem ser mostrados a quem chamou. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/** Erros não previstos viram 500, sem expor detalhes na resposta. */
export function toErrorResponse(error: unknown, logger: Logger): Response {
  if (error instanceof AppError) {
    const { code, message, status } = error;
    return Response.json({ error: { code, message } }, { status });
  }

  logger.error("unexpected_error", {
    name: error instanceof Error ? error.name : typeof error,
    message: error instanceof Error ? error.message : String(error),
  });
  return Response.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "Não foi possível concluir a operação.",
      },
    },
    { status: 500 },
  );
}
