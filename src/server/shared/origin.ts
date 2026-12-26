import "server-only";
import { getEnv } from "./env";
import { AppError } from "./errors";

/** Métodos que só leem, e por isso não dependem de onde o pedido partiu. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Origens que podem alterar dados: a do sistema (`APP_URL`) e, numa prévia da
 * Vercel, os endereços da própria prévia, que mudam a cada publicação.
 */
export function trustedOrigins(
  appUrl: string,
  platform: Record<string, string | undefined>,
): string[] {
  if (platform.VERCEL_ENV !== "preview") return [appUrl];
  const hosts = [platform.VERCEL_URL, platform.VERCEL_BRANCH_URL];
  return [appUrl, ...hosts.filter(Boolean).map((host) => `https://${host}`)];
}

/**
 * Recusa a alteração de dados pedida a partir de outro site. O navegador sempre
 * envia `Origin` nesses pedidos, então a falta do cabeçalho também é recusada.
 */
export function assertTrustedOrigin(
  request: Pick<Request, "method" | "headers">,
): void {
  if (SAFE_METHODS.has(request.method)) return;

  const origin = request.headers.get("origin");
  const trusted = trustedOrigins(getEnv().APP_URL, process.env);
  if (origin && trusted.includes(origin)) return;

  throw new AppError(
    "INVALID_ORIGIN",
    "Origem da requisição não permitida.",
    403,
  );
}
