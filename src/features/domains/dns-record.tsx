import { CopyButton } from "@/components/ui/copy-button";

function Row({
  term,
  value,
  copyLabel,
}: {
  term: string;
  value: string;
  copyLabel?: string;
}) {
  return (
    // Alinhado pelo topo, o botão não se move quando o aviso aparece embaixo.
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4">
      <dt className="w-20 text-muted sm:pt-3">{term}</dt>
      <dd className="min-w-0 flex-[1_1_15rem] font-mono text-lg wrap-anywhere sm:pt-2.5">
        {value}
      </dd>
      {copyLabel && (
        <dd>
          <CopyButton text={value} label={copyLabel} />
        </dd>
      )}
    </div>
  );
}

/** O registro TXT a criar no provedor de DNS. */
export function DnsRecord({ name, value }: { name: string; value: string }) {
  return (
    <dl className="divide-y divide-divider rounded-lg border border-divider bg-white px-6">
      <Row term="Tipo" value="TXT" />
      <Row term="Nome" value={name} copyLabel="Copiar nome" />
      <Row term="Valor" value={value} copyLabel="Copiar valor" />
    </dl>
  );
}
