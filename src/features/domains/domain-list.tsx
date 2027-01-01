import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import type { DomainSummary } from "@/server/modules/iam";
import { describeDomain } from "./domain-copy";

const CELL =
  "lg:border-b lg:border-divider lg:px-5 lg:py-4 lg:group-last:border-b-0";

const COLUMNS = [
  { title: "Domínio", width: "w-[34%]" },
  { title: "Estado", width: "w-[16%]" },
  { title: "Situação", width: "w-[30%]" },
  { title: "Próxima ação", width: "w-[20%]" },
];

export function DomainList({ domains }: { domains: DomainSummary[] }) {
  if (domains.length === 0) {
    return (
      <p className="rounded-lg border border-divider bg-white p-6 text-muted">
        Você ainda não cadastrou nenhum domínio.
      </p>
    );
  }

  // Em tela larga, uma tabela; em tela estreita, cada domínio vira um bloco. Os
  // papéis explícitos mantêm a leitura como tabela quando o CSS muda o `display`.
  return (
    // `relative` prende aqui os textos só para leitor de tela, que são
    // posicionados em absoluto e alargariam a página inteira.
    <div className="relative rounded-lg border border-divider bg-white">
      <table
        role="table"
        className="w-full border-separate border-spacing-0 text-left max-lg:block"
      >
        <thead role="rowgroup" className="max-lg:sr-only">
          <tr role="row" className="text-sm text-muted">
            {COLUMNS.map(({ title, width }) => (
              <th
                key={title}
                role="columnheader"
                scope="col"
                className={`border-b border-divider px-5 py-3 font-semibold ${width}`}
              >
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-lg:block">
          {domains.map((domain) => {
            const { situation, action } = describeDomain(domain);
            return (
              <tr
                key={domain.id}
                role="row"
                className="group border-divider max-lg:flex max-lg:flex-col max-lg:items-start max-lg:gap-2 max-lg:border-b max-lg:p-4 max-lg:last:border-b-0"
              >
                <th
                  role="rowheader"
                  scope="row"
                  className={`${CELL} font-mono wrap-anywhere`}
                >
                  {domain.hostname}
                </th>
                <td role="cell" className={CELL}>
                  <StatusBadge kind="domain" status={domain.status} />
                </td>
                <td role="cell" className={CELL}>
                  {situation}
                </td>
                <td role="cell" className={CELL}>
                  <Link
                    href={`/dominios/${domain.id}`}
                    className="inline-flex min-h-11 items-center whitespace-nowrap underline underline-offset-4"
                  >
                    {action}
                    {/* Sem a tabela à vista, o texto sozinho não diz de quem é. */}
                    <span className="sr-only"> de {domain.hostname}</span>
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
