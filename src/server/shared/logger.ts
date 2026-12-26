import "server-only";
import { randomUUID } from "node:crypto";
import { inspect } from "node:util";

type Level = "info" | "warn" | "error";
type Fields = Record<string, string | number | boolean | null | undefined>;

/** Comparado com o nome do campo em minúsculas, sem `_` e `-`. */
const SENSITIVE =
  /otp|token|secret|password|cookie|authorization|jwt|signature|^sig$|^code$|^to$|key(?!version)|hmac|session|credential|email|url/;

const isSensitive = (field: string) =>
  SENSITIVE.test(field.toLowerCase().replace(/[_-]/g, ""));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sequências longas com cara de aleatórias: tokens, assinaturas, HMACs e
 * chaves. UUIDs ficam, pois identificam registros sem dar acesso a nada.
 */
function redactOpaque(value: string): string {
  const random = /\d/.test(value) || /[a-z].*[A-Z]|[A-Z].*[a-z]/.test(value);
  return random && !UUID.test(value) ? "[omitido]" : value;
}

const SECRET_VARIABLES = [
  "JWT_SECRET",
  "OTP_HMAC_SECRET",
  "CRON_SECRET",
  "QR_SIGNING_KEYS",
  "VIRUSTOTAL_API_KEY",
  "EMAIL_API_KEY",
  "PROOF_ACCESS_KEY",
];

/**
 * Tira as chaves do próprio ambiente, qualquer que seja o formato delas. Em
 * `QR_SIGNING_KEYS`, cada chave entre aspas é tratada em separado.
 */
function redactSecrets(text: string): string {
  const secrets = SECRET_VARIABLES.flatMap(
    (name) => process.env[name]?.match(/[^\s"]{8,}/g) ?? [],
  );
  return secrets.reduce(
    (clean, secret) => clean.replaceAll(secret, "[omitido]"),
    text,
  );
}

/**
 * Remove de textos livres parâmetros de consultas, endereços, assinaturas,
 * JWTs, e-mails, chaves e códigos de acesso. Aplicar duas vezes não muda nada.
 */
export function redactText(text: string): string {
  return (
    redactSecrets(text)
      // O erro do ORM lista os valores enviados na consulta.
      .replace(/\nparams: [\s\S]*/, "\n[parâmetros omitidos]")
      .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[url]")
      .replace(/\?(?=[\w.%-]+=)[^\s"'<>]*/g, "?[omitido]")
      .replace(/\bsig=[^&\s"']+/gi, "sig=[omitido]")
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[jwt]")
      .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, "[email]")
      .replace(/\bBearer\s+[\w.~+/=-]+/gi, "Bearer [omitido]")
      .replace(/[\w+-]{32,}={0,2}/g, redactOpaque)
      .replace(/\b\d{6}\b/g, "[codigo]")
  );
}

const KEPT_PROPERTIES = ["code", "constraint", "digest"] as const;
const MAX_CAUSES = 3;

/**
 * Cópia de um erro com a mensagem limpa, a mesma pilha e a causa. As demais
 * propriedades ficam de fora, pois podem carregar os dados da operação.
 */
export function sanitizeError(error: Error, depth = 0): Error {
  const message = redactText(error.message);
  const { cause } = error;
  const options =
    cause === undefined || depth >= MAX_CAUSES
      ? undefined
      : {
          cause:
            cause instanceof Error
              ? sanitizeError(cause, depth + 1)
              : redactText(String(cause)),
        };
  const clean = new Error(message, options);
  clean.name = error.name;

  // A pilha repete a mensagem; dela só interessam as linhas de código.
  const stack = error.stack ?? "";
  const at = stack.indexOf(error.message);
  const frames = stack
    .slice(at < 0 ? 0 : at + error.message.length)
    .split("\n")
    .filter((line) => /^\s+at /.test(line));
  clean.stack = [`${error.name}: ${message}`, ...frames].join("\n");

  for (const name of KEPT_PROPERTIES) {
    const value = (error as Partial<Record<typeof name, unknown>>)[name];
    if (typeof value === "string") Object.assign(clean, { [name]: value });
  }
  return clean;
}

/** O erro limpo como texto, para um campo do registro. */
export function describeError(error: unknown): string {
  return error instanceof Error
    ? inspect(sanitizeError(error))
    : redactText(String(error));
}

/**
 * O Next imprime sozinho os erros não tratados, com todas as propriedades. Aqui
 * cada `Error` enviado ao console é trocado pela cópia limpa, que o Next ainda
 * consegue ligar ao código-fonte no desenvolvimento.
 */
export function redactErrorLogs(target: Pick<Console, "error" | "warn">): void {
  for (const level of ["error", "warn"] as const) {
    const write = target[level].bind(target);
    target[level] = (...args: unknown[]) =>
      write(
        ...args.map((arg) =>
          arg instanceof Error ? sanitizeError(arg) : arg,
        ),
      );
  }
}

/** Usa o identificador da plataforma quando existe; senão, gera um. */
export function requestIdFrom(
  header: string | string[] | null | undefined,
): string {
  return (typeof header === "string" && header) || randomUUID();
}

export function createLogger(requestId: string) {
  const write = (level: Level, event: string, fields: Fields = {}) => {
    const safe = Object.entries(fields).map(([key, value]) => {
      if (isSensitive(key)) return [key, "[omitido]"];
      return [key, typeof value === "string" ? redactText(value) : value];
    });
    console[level](
      JSON.stringify({
        ...Object.fromEntries(safe),
        time: new Date().toISOString(),
        level,
        requestId,
        event,
      }),
    );
  };
  return {
    info: (event: string, fields?: Fields) => write("info", event, fields),
    warn: (event: string, fields?: Fields) => write("warn", event, fields),
    error: (event: string, fields?: Fields) => write("error", event, fields),
  };
}

export type Logger = ReturnType<typeof createLogger>;
