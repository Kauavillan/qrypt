"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import {
  generateToken,
  listProofs,
  parseHostname,
  recordName,
  recordValue,
  runOwnershipProof,
} from "@/server/modules/iam";
import { getEnv } from "@/server/shared/env";

export interface ProofState {
  hostname: string;
  token: string;
  error?: string;
  instructions?: { name: string; value: string };
  /** Último retorno do servidor, exibido sem tratamento. */
  output?: unknown;
  verdict?: {
    dohProven: boolean;
    authoritativeFound: boolean;
    database: string;
  };
}

const formSchema = z.object({
  intent: z.enum(["generate", "verify", "list"]),
  hostname: z.string().max(253).default(""),
  token: z.string().trim().max(100).default(""),
  accessKey: z.string().max(200).default(""),
});

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Em produção, sem chave configurada, a prova fica bloqueada. */
function accessError(provided: string): string | null {
  const { PROOF_ACCESS_KEY } = getEnv();
  if (!PROOF_ACCESS_KEY) {
    return process.env.NODE_ENV === "production"
      ? "Defina PROOF_ACCESS_KEY no ambiente para usar esta página publicada."
      : null;
  }
  return timingSafeEqual(digest(provided), digest(PROOF_ACCESS_KEY))
    ? null
    : "Chave de acesso incorreta.";
}

export async function proofAction(
  previous: ProofState,
  formData: FormData,
): Promise<ProofState> {
  const form = formSchema.safeParse(Object.fromEntries(formData));
  if (!form.success) return { ...previous, error: "Formulário inválido." };

  const { intent, accessKey } = form.data;
  const base = { hostname: form.data.hostname, token: form.data.token };

  const denied = accessError(accessKey);
  if (denied) return { ...base, error: denied };

  if (intent === "list") return { ...base, output: await listProofs() };

  const parsed = parseHostname(form.data.hostname);
  if (!parsed.ok) {
    return {
      ...base,
      error: "Hostname inválido. Use algo como exemplo.com.br.",
    };
  }
  const { hostname } = parsed;

  if (intent === "generate") {
    const token = generateToken();
    const instructions = {
      name: recordName(hostname),
      value: recordValue(token),
    };
    return {
      hostname,
      token,
      instructions,
      output: { token, ...instructions },
    };
  }

  if (!/^[A-Za-z0-9_-]{43}$/.test(form.data.token)) {
    return {
      ...base,
      error: "Gere um token ou cole um de 43 caracteres Base64url.",
    };
  }

  const output = await runOwnershipProof(hostname, form.data.token);
  return {
    hostname,
    token: form.data.token,
    instructions: {
      name: recordName(hostname),
      value: recordValue(form.data.token),
    },
    output,
    verdict: {
      dohProven: output.report.dohProven,
      authoritativeFound: output.report.authoritativeFound,
      database: output.database.kind,
    },
  };
}
