"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function leave() {
    setPending(true);
    setFailed(false);
    const response = await fetch("/api/auth/session", {
      method: "DELETE",
    }).catch(() => undefined);
    // Recarrega a página, para nada da conta ficar na memória do navegador.
    if (response?.ok) return window.location.replace("/login");
    // Sem a confirmação do servidor, a sessão continua aberta.
    setFailed(true);
    setPending(false);
  }

  return (
    // Preso à direita, o botão não sai do lugar quando o erro aparece.
    <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3">
      {failed && <ErrorMessage>Não foi possível sair.</ErrorMessage>}
      <Button variant="link" pending={pending} onClick={leave}>
        {pending ? "Saindo…" : "Sair"}
      </Button>
    </div>
  );
}
