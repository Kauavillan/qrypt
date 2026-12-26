import "server-only";

export type DnsTxtResult =
  | { kind: "found"; records: string[]; dnssecValidated: boolean }
  | { kind: "not_found" }
  | { kind: "error"; reason: string };

/** Resultado de uma consulta, com o retorno bruto para diagnóstico. */
export interface DnsProbe {
  result: DnsTxtResult;
  raw: unknown;
  durationMs: number;
}

export interface DnsResolver {
  readonly label: string;
  resolveTxt(name: string): Promise<DnsProbe>;
}
