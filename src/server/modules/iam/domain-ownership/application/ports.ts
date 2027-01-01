import "server-only";
import type { DomainState } from "../domain/domain-state";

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

export interface DomainRecord extends DomainState {
  id: string;
  userId: string;
  hostname: string;
  /** Publicado no DNS pelo dono; não é segredo. */
  token: string;
}

export interface NewDomain extends DomainState {
  userId: string;
  hostname: string;
  registrableDomain: string;
  token: string;
}

/** Nenhuma operação enxerga os domínios removidos. */
export interface DomainRepository {
  /** `undefined` quando a conta já tem esse hostname. */
  insert(domain: NewDomain): Promise<DomainRecord | undefined>;
  /** Do mais novo ao mais antigo. */
  listByUser(userId: string): Promise<DomainRecord[]>;
  /** Não confere o dono: isso é de quem chama. */
  findById(id: string): Promise<DomainRecord | undefined>;
  /**
   * Grava o token novo só se o domínio ainda estiver como foi lido.
   * `undefined` quando mudou no meio do caminho.
   */
  renewToken(
    previous: DomainRecord,
    next: DomainState & { token: string },
  ): Promise<DomainRecord | undefined>;
}
