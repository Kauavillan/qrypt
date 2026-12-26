import "server-only";
import { z } from "zod";

const secret = z.string().regex(/^\S{32,}$/);
const required = z.string().trim().min(1);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Só a origem, em `https`; `http` vale apenas na própria máquina. */
const origin = z
  .url({ protocol: /^https?$/ })
  .refine((value) => {
    const url = new URL(value);
    const secure = url.protocol === "https:" || LOCAL_HOSTS.has(url.hostname);
    const bare = url.pathname === "/" && !/[?#]/.test(value);
    return secure && bare && !url.username && !url.password;
  })
  .transform((value) => new URL(value).origin);

const signingKeys = z
  .string()
  .transform((value, context): unknown => {
    try {
      return JSON.parse(value);
    } catch {
      // A mensagem do JSON.parse cita o conteúdo, que aqui é um segredo.
      context.addIssue({ code: "custom", message: "JSON inválido" });
      return z.NEVER;
    }
  })
  .pipe(z.record(z.string().regex(/^[1-9]\d*$/), secret));

const schema = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    APP_URL: origin,
    VERIFIER_URL: origin,
    JWT_SECRET: secret,
    OTP_HMAC_SECRET: secret,
    QR_SIGNING_KEYS: signingKeys,
    QR_SIGNING_ACTIVE_VERSION: z.string().regex(/^[1-9]\d*$/),
    VIRUSTOTAL_API_KEY: required,
    EMAIL_API_KEY: required,
    EMAIL_FROM: required,
    CRON_SECRET: secret,
    /** Senha exigida pela página de teste de DNS quando publicada. */
    PROOF_ACCESS_KEY: z.string().optional(),
  })
  .refine((env) => env.QR_SIGNING_ACTIVE_VERSION in env.QR_SIGNING_KEYS, {
    path: ["QR_SIGNING_ACTIVE_VERSION"],
    message: "versão sem chave em QR_SIGNING_KEYS",
  })
  .superRefine((env, context) => {
    // Cada finalidade tem o próprio segredo.
    const secrets: [string, string][] = [
      ["JWT_SECRET", env.JWT_SECRET],
      ["OTP_HMAC_SECRET", env.OTP_HMAC_SECRET],
      ["CRON_SECRET", env.CRON_SECRET],
      ...Object.values(env.QR_SIGNING_KEYS).map(
        (key): [string, string] => ["QR_SIGNING_KEYS", key],
      ),
    ];
    const seen = new Set<string>();
    for (const [name, value] of secrets) {
      if (seen.has(value))
        context.addIssue({
          code: "custom",
          path: [name],
          message: "segredo repetido",
        });
      seen.add(value);
    }
  });

export type Env = z.infer<typeof schema>;

/** O erro lista apenas os nomes das variáveis, nunca os valores. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  const names = new Set(result.error.issues.map((issue) => issue.path[0]));
  throw new Error(
    `Variáveis de ambiente ausentes ou inválidas: ${[...names].join(", ")}`,
  );
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
