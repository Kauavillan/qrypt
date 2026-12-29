import "server-only";
import { z } from "zod";
import { config } from "@/server/shared/config";

/** Caracteres que não aparecem na tela, como o espaço de largura zero. */
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/gu;

/**
 * Nome exibido aos leitores: uma só linha, com algo que se leia, sem caracteres
 * de controle nem os que invertem a direção do texto.
 */
export const displayNameSchema = z
  .string()
  // Um nome colado de planilha ou documento pode trazer tabulações e quebras.
  .overwrite((value) => value.replace(/\s+/g, " ").trim())
  .max(config.account.displayNameMaxLength)
  .regex(/^[^\p{Cc}\u202A-\u202E\u2066-\u2069]*$/u)
  .refine((value) => /[\p{L}\p{N}]/u.test(value.replace(INVISIBLE, "")));

/** Regra de uma senha nova. Vale o tamanho, sem exigir tipos de caracteres. */
export const newPasswordSchema = z
  .string()
  .min(config.password.minLength)
  .max(config.password.maxLength);

/** Senha informada para entrar: só o teto, para limitar o cálculo do hash. */
export const passwordSchema = z.string().min(1).max(config.password.maxLength);
