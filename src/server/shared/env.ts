import "server-only";
import { z } from "zod";

const optional = z.preprocess((v) => v || undefined, z.string().optional());

// A validação de todas as variáveis da §10.3 na inicialização é da task 02.
const schema = z.object({
  DATABASE_URL: optional,
  /** Temporária, só da prova técnica: protege a página publicada. */
  PROOF_ACCESS_KEY: optional,
});

export function readEnv() {
  return schema.parse(process.env);
}
