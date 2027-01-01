"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { postJson } from "@/features/shared/post-json";

export function RenewTokenButton({ domainId }: { domainId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // Ao navegar, o Next só esconde a página: na volta, o botão recomeça.
  useLayoutEffect(
    () => () => {
      setPending(false);
      setError(undefined);
    },
    [],
  );

  async function renew() {
    setPending(true);
    setError(undefined);
    const result = await postJson(`/api/domains/${domainId}/token`, {});
    // Com o token novo, a página volta do servidor sem este botão.
    if (result.ok) return router.refresh();
    if (result.code === "UNAUTHENTICATED") {
      return window.location.replace("/login");
    }
    // A recusa pode vir de uma tela velha: a página volta com a situação atual.
    if (
      result.code === "TOKEN_NOT_RENEWABLE" ||
      result.code === "DOMAIN_CHANGED"
    ) {
      router.refresh();
    }
    setError(result.message);
    setPending(false);
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <Button pending={pending} onClick={renew}>
        {pending ? "Gerando…" : "Gerar novo token"}
      </Button>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </div>
  );
}
