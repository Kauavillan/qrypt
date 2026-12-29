import "server-only";
import { z } from "zod";

/** Um endereço tem uma só forma no banco: sem espaços e em minúsculas. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());
