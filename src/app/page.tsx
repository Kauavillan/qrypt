import { ProofForm } from "@/features/domain-proof/proof-form";

// Página temporária da task 01; sai quando as telas reais existirem.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">
          Prova técnica: posse de domínio por DNS
        </h1>
        <p className="text-muted">
          Gere o token, publique o registro TXT no seu domínio e consulte.
        </p>
      </header>
      <ProofForm />
    </main>
  );
}
