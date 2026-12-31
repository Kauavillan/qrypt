import "server-only";
import { AppError } from "./errors";

/**
 * Entrega o recurso só ao dono. Inexistente e de outra conta dão a mesma
 * resposta, para não revelar o que existe.
 */
export function ensureOwned<Resource extends { userId: string }>(
  resource: Resource | undefined,
  userId: string,
): Resource {
  if (resource && resource.userId === userId) return resource;
  throw new AppError("NOT_FOUND", "Recurso não encontrado.", 404);
}
