import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DomainDetailView } from "@/features/domains/domain-detail";
import { getDomain, requireSession } from "@/server/modules/iam";
import { AppError } from "@/server/shared/errors";

const TITLE = "Domínio | QRypt";

export const metadata: Metadata = { title: TITLE };

export default function DomainPage({ params }: PageProps<"/dominios/[id]">) {
  return (
    <>
      {/* Vem junto com a tela: o de `metadata` chega depois, quando o leitor de tela já anunciou. */}
      <title>{TITLE}</title>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Domain params={params} />
      </Suspense>
    </>
  );
}

async function Domain({ params }: Pick<PageProps<"/dominios/[id]">, "params">) {
  const { userId } = await requireSession();
  const { id } = await params;
  const domain = await getDomain(userId, id).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  });

  return <DomainDetailView domain={domain} />;
}
