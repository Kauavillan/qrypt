import type { Metadata } from "next";
import { Suspense } from "react";
import { requireSession } from "@/server/modules/iam";

export const metadata: Metadata = { title: "Meus domínios | QRypt" };

export default function DomainsPage() {
  // A sessão só é conhecida no pedido, fora da parte pré-renderizada.
  return (
    <Suspense fallback={<p className="text-muted">Carregando…</p>}>
      <Domains />
    </Suspense>
  );
}

async function Domains() {
  await requireSession();

  return (
    <>
      <h1 className="text-3xl font-semibold">Meus domínios</h1>
      <p className="text-muted">
        O cadastro de domínios ainda está em construção.
      </p>
    </>
  );
}
