import "server-only";

export const TOKEN_BYTES = 32;

/** Prefixo do nome e do valor do registro TXT. */
const DNS_LABEL = "qrypt";

export function recordName(hostname: string): string {
  return `_${DNS_LABEL}.${hostname}`;
}

export function recordValue(token: string): string {
  return `${DNS_LABEL}=${token}`;
}

/** Retorna o hostname normalizado ou `null` quando a entrada deve ser recusada. */
export function normalizeHostname(input: string): string | null {
  const trimmed = input.trim().toLowerCase().replace(/\.$/, "");
  if (!trimmed || /[\s/\\:@?#[\]%]/.test(trimmed)) return null;

  let hostname: string;
  try {
    hostname = new URL(`https://${trimmed}`).hostname; // converte IDN em Punycode
  } catch {
    return null;
  }

  const labels = hostname.split(".");
  const label = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
  const isIpv4 = /^\d+$/.test(labels.at(-1) ?? "");
  if (hostname.length > 253 || labels.length < 2 || isIpv4) return null;
  if (hostname === "localhost" || !labels.every((l) => label.test(l)))
    return null;
  return hostname;
}
