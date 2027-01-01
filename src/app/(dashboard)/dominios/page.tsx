import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClassName } from "@/components/ui/button";
import { DomainList } from "@/features/domains/domain-list";
import { listDomains, requireSession } from "@/server/modules/iam";

const TITLE = "Meus domínios | QRypt";

export const metadata: Metadata = { title: TITLE };

export default function DomainsPage() {
  // A sessão só é conhecida no pedido, fora da parte pré-renderizada.
  return (
    <>
      {/* Vem junto com a tela: o de `metadata` chega depois, quando o leitor de tela já anunciou. */}
      <title>{TITLE}</title>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Domains />
      </Suspense>
    </>
  );
}

async function Domains() {
  const { userId } = await requireSession();
  const domains = await listDomains(userId);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Meus domínios</h1>
        <Link href="/dominios/novo" className={buttonClassName()}>
          Cadastrar domínio
        </Link>
      </div>
      <DomainList domains={domains} />
    </>
  );
}
