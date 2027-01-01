import "server-only";
import { parse } from "tldts";

export type HostnameRefusal = "ip" | "localhost" | "public-suffix" | "invalid";

export type ParsedHostname =
  | { ok: true; hostname: string; registrableDomain: string }
  | { ok: false; reason: HostnameRefusal };

/** O que não faz parte de um nome: caminho, porta, credenciais, espaço ou controle. */
const NOT_A_NAME = /[\s\p{Cc}/\\:@?#[\]%]/u;
const IPV6 = /^\[?(?:[0-9a-f.]*:){2,}[0-9a-f.]*\]?$/;
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const MAX_LENGTH = 253;

const refuse = (reason: HostnameRefusal): ParsedHostname => ({
  ok: false,
  reason,
});

/** Converte em Punycode e tira o ponto final; `null` se não for um host. */
function toAscii(name: string): string | null {
  try {
    return new URL(`https://${name}`).hostname.replace(/\.$/, "");
  } catch {
    return null;
  }
}

/** Normaliza a entrada e diz a qual domínio registrável o hostname pertence. */
export function parseHostname(input: string): ParsedHostname {
  const name = input.trim().toLowerCase();
  if (IPV6.test(name)) return refuse("ip");
  if (NOT_A_NAME.test(name)) return refuse("invalid");

  const hostname = toAscii(name);
  if (
    !hostname ||
    hostname.length > MAX_LENGTH ||
    !hostname.split(".").every((label) => LABEL.test(label))
  )
    return refuse("invalid");

  // Sufixos privados, como github.io, separam donos diferentes.
  const { isIp, isIcann, isPrivate, domain } = parse(hostname, {
    allowPrivateDomains: true,
    extractHostname: false,
  });
  if (isIp) return refuse("ip");
  if (hostname === "localhost" || hostname.endsWith(".localhost"))
    return refuse("localhost");
  // Um sufixo fora da lista pública não existe no DNS público.
  if (!isIcann && !isPrivate) return refuse("invalid");
  if (!domain) return refuse("public-suffix");
  return { ok: true, hostname, registrableDomain: domain };
}
