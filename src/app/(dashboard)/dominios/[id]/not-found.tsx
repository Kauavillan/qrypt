import { BackToDomains } from "@/features/domains/domain-detail";

export default function DomainNotFound() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-3xl font-semibold">Domínio não encontrado</h1>
      <p>Confira o endereço ou volte para a lista.</p>
      <BackToDomains />
    </div>
  );
}
