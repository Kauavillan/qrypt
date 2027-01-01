"use client";

import { Button } from "@/components/ui/button";

/** Falha ao montar uma tela do painel, como o banco fora do ar. */
export default function DashboardError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold">
        Não foi possível carregar a página
      </h1>
      <p>Tente novamente em instantes.</p>
      <Button onClick={retry}>Tentar de novo</Button>
    </div>
  );
}
