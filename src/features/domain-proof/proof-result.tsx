import type { ProofState } from "./actions";
import { StatusLine } from "./status-line";

export function ProofResult({ state }: { state: ProofState }) {
  const { error, instructions, verdict, output } = state;
  if (error) return <StatusLine tone="blocked">{error}</StatusLine>;
  if (!output) return null;

  return (
    <div className="flex flex-col gap-3">
      {instructions && (
        <dl className="grid gap-1 rounded-md border border-divider bg-white p-3 text-sm">
          <dt className="font-semibold">Tipo</dt>
          <dd className="font-mono">TXT</dd>
          <dt className="font-semibold">Nome</dt>
          <dd className="font-mono break-all">{instructions.name}</dd>
          <dt className="font-semibold">Valor</dt>
          <dd className="font-mono break-all">{instructions.value}</dd>
          <dd className="text-muted">
            Alguns provedores acrescentam o domínio ao campo Nome sozinhos.
          </dd>
        </dl>
      )}
      {verdict && (
        <>
          <StatusLine tone={verdict.dohProven ? "verified" : "pending"}>
            DoH (regra do projeto): token{" "}
            {verdict.dohProven ? "retornado pelos dois" : "não comprovado"}
          </StatusLine>
          <StatusLine tone={verdict.authoritativeFound ? "verified" : "pending"}>
            Consulta autoritativa: token{" "}
            {verdict.authoritativeFound ? "encontrado" : "não encontrado"}
          </StatusLine>
          <StatusLine
            tone={verdict.database === "saved" ? "verified" : "blocked"}
          >
            Banco:{" "}
            {verdict.database === "saved"
              ? "resultado gravado"
              : "não gravado (motivo em database, abaixo)"}
          </StatusLine>
        </>
      )}
      <h2 className="font-semibold">Retorno completo</h2>
      <pre className="overflow-x-auto rounded-md border border-divider bg-white p-3 font-mono text-xs">
        {JSON.stringify(output, null, 2)}
      </pre>
    </div>
  );
}
