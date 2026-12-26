import "server-only";
import { randomUUID } from "node:crypto";

type Level = "info" | "warn" | "error";
type Fields = Record<string, string | number | boolean | null | undefined>;

/** Comparado com o nome do campo em minúsculas, sem `_` e `-`. */
const SENSITIVE =
  /otp|token|secret|password|cookie|authorization|jwt|signature|^sig$|^code$|^to$|key(?!version)|hmac|session|credential|email|url/;

const isSensitive = (field: string) =>
  SENSITIVE.test(field.toLowerCase().replace(/[_-]/g, ""));

/** Remove de textos livres endereços, assinaturas, JWTs e e-mails. */
function redactText(text: string): string {
  return text
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[url]")
    .replace(/\bsig=[^&\s"']+/gi, "sig=[omitido]")
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[jwt]")
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, "[email]");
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
