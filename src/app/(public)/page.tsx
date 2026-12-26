import { ProofForm } from "@/features/domain-proof/proof-form";

export default function Home() {
  return (
    <div className="flex flex-col gap-6 px-6 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">
          Prova técnica: posse de domínio por DNS
        </h1>
        <p className="text-muted">
          Gere o token, publique o registro TXT no seu domínio e consulte.
        </p>
      </header>
      <ProofForm />
    </div>
  );
}
