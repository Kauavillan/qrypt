import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import type { DomainDetail } from "@/server/modules/iam";
import { DnsRecord } from "./dns-record";
import { describeDomain } from "./domain-copy";
import { formatDeadline } from "./format-deadline";
import { RenewTokenButton } from "./renew-token-button";

export function BackToDomains() {
  return (
    <Link
      href="/dominios"
      className="inline-flex min-h-11 items-center self-start underline underline-offset-4"
    >
      Voltar para domínios
    </Link>
  );
}

export function DomainDetailView({ domain }: { domain: DomainDetail }) {
  const { hostname, record, status, statusReason, tokenExpiresAt } = domain;
  const { situation } = describeDomain(domain);
  /** Falta o emissor publicar o registro. */
  const awaitingRecord = record !== null && !domain.ownershipVerified;
  /** Os códigos do domínio já estão bloqueados. */
  const suspended = status === "SUSPENDED";

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackToDomains />
        <h1
          className={`text-3xl font-semibold wrap-anywhere ${awaitingRecord ? "" : "font-mono"}`}
        >
          {!awaitingRecord
            ? hostname
            : suspended
              ? "Publique o registro de novo"
              : "Comprove que o domínio é seu"}
        </h1>
        {/* Fica na tela quando o estado muda, e o leitor de tela anuncia. */}
        <div role="status" className="flex flex-wrap items-center gap-3">
          <StatusBadge kind="domain" status={status} />
          <p>{situation}</p>
        </div>
      </div>

      {record && (
        <>
          <p>
            {!awaitingRecord
              ? "Mantenha este registro publicado no DNS de "
              : suspended
                ? "Publique este registro de novo no painel DNS de "
                : "Crie este registro no painel DNS de "}
            <strong className="font-mono wrap-anywhere">{hostname}</strong>.
            {!awaitingRecord &&
              !suspended &&
              " Se ele sumir, os QR codes são bloqueados."}
          </p>
          <DnsRecord name={record.name} value={record.value} />
          <div className="flex flex-col gap-2 text-muted">
            <p>
              Alguns provedores acrescentam o domínio ao campo Nome sozinhos.
              Confira se ele não ficou repetido.
            </p>
            {tokenExpiresAt && (
              <p>
                O token vale até {formatDeadline(tokenExpiresAt)} (horário de
                Brasília).
              </p>
            )}
            {awaitingRecord && (
              <>
                <p>
                  {suspended
                    ? "Os QR codes continuam bloqueados até o registro ser encontrado e a análise de reputação ser aprovada."
                    : "Mantenha o registro publicado: se ele sumir, os QR codes são bloqueados."}
                </p>
                <p>A verificação do registro ainda não está disponível.</p>
              </>
            )}
          </div>
        </>
      )}

      {status === "REJECTED" && statusReason === "TOKEN_EXPIRED" && (
        <>
          <p>
            Gere um token novo e publique o registro com o valor que aparecer.
            O valor antigo deixa de valer.
          </p>
          <RenewTokenButton domainId={domain.id} />
        </>
      )}
      {status === "REJECTED" && statusReason === "REPUTATION" && (
        <p>
          A análise apontou o domínio como malicioso. Ele não pode ser usado em
          QR codes.
        </p>
      )}
    </div>
  );
}
