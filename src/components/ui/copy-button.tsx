"use client";

import { useLayoutEffect, useState } from "react";
import { Button } from "./button";

interface CopyButtonProps {
  text: string;
  /** O que o botão copia, como "Copiar nome". */
  label: string;
}

/** Avisa os outros botões de copiar que a área de transferência vai mudar. */
const COPY_EVENT = "app:copy";

/** Copia um texto e avisa se deu certo. */
export function CopyButton({ text, label }: CopyButtonProps) {
  const [outcome, setOutcome] = useState<"copied" | "failed">();

  useLayoutEffect(() => {
    const clear = () => setOutcome(undefined);
    window.addEventListener(COPY_EVENT, clear);
    return () => {
      window.removeEventListener(COPY_EVENT, clear);
      // Ao navegar, o Next só esconde a página: o aviso não volta com ela.
      clear();
    };
  }, []);

  async function copy() {
    // Só o último aviso fica: é ele que diz o que está na área de transferência.
    window.dispatchEvent(new Event(COPY_EVENT));
    try {
      await navigator.clipboard.writeText(text);
      setOutcome("copied");
    } catch {
      setOutcome("failed");
    }
  }

  return (
    // Largura fixa: o texto do aviso não empurra o botão.
    <div className="flex w-28 flex-col items-start gap-1">
      <Button variant="secondary" aria-label={label} onClick={copy}>
        Copiar
      </Button>
      {/* Sempre presente, para o leitor de tela anunciar o que entrar. */}
      <p role="status" className="text-sm font-semibold">
        {outcome === "copied" && "Copiado."}
        {outcome === "failed" && "Não foi possível copiar. Selecione o texto."}
      </p>
    </div>
  );
}
