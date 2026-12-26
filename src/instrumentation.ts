import type { Instrumentation } from "next";

/** Roda uma vez na inicialização do servidor: sem ambiente válido, não sobe. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkEnvironment, protectLogs } =
      await import("./instrumentation-node");
    protectLogs();
    checkEnvironment();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { createLogger, requestIdFrom } =
    await import("@/server/shared/logger");
  createLogger(requestIdFrom(request.headers["x-vercel-id"])).error(
    "request_error",
    {
      method: request.method,
      route: context.routePath,
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
    },
  );
};
