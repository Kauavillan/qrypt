import "server-only";
import { z } from "zod";

const optional = z.preprocess((v) => v || undefined, z.string().optional());

const schema = z.object({
  DATABASE_URL: optional,
  /** Senha exigida pela página de teste de DNS quando publicada. */
  PROOF_ACCESS_KEY: optional,
});

export function readEnv() {
  return schema.parse(process.env);
}
