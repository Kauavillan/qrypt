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
