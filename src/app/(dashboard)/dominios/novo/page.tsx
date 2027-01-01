import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToDomains } from "@/features/domains/domain-detail";
import { NewDomainForm } from "@/features/domains/new-domain-form";
import { ResetOnHide } from "@/features/shared/reset-on-hide";
import { requireSession } from "@/server/modules/iam";

const TITLE = "Cadastrar domínio | QRypt";

export const metadata: Metadata = { title: TITLE };

export default function NewDomainPage() {
  return (
    <>
      {/* Vem junto com a tela: o de `metadata` chega depois, quando o leitor de tela já anunciou. */}
      <title>{TITLE}</title>
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <NewDomain />
      </Suspense>
    </>
  );
}

async function NewDomain() {
  await requireSession();

  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-3">
        <BackToDomains />
        <h1 className="text-3xl font-semibold">Cadastrar domínio</h1>
        <p>
          Informe um domínio seu. Você vai provar que o controla criando um
          registro no DNS.
        </p>
      </div>
      {/* Na próxima visita, o formulário está vazio de novo. */}
      <ResetOnHide>
        <NewDomainForm />
      </ResetOnHide>
    </div>
  );
}
