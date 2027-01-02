"use client";

import { useLayoutEffect, useState, type ComponentProps } from "react";
import { LuEye, LuEyeClosed } from "react-icons/lu";

/** Campo de senha que começa escondido, com um botão para mostrar ou esconder. */
export function PasswordInput({
  className = "",
  ...props
}: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);

  // Ao navegar, o Next só esconde a página: a senha não pode voltar à mostra.
  useLayoutEffect(() => () => setVisible(false), []);

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        // À mostra, o navegador trataria a senha como um texto qualquer.
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        // O Edge desenha um olho próprio, que ficaria em dobro.
        className={`${className} pr-13 [&::-ms-reveal]:hidden`}
      />
      <button
        type="button"
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-controls={props.id}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-12 cursor-pointer items-center justify-center rounded-lg text-muted hover:text-brand"
      >
        {visible ? (
          <LuEyeClosed
            className="size-5"
            aria-hidden="true"
            data-icon="eye-closed"
          />
        ) : (
          <LuEye className="size-5" aria-hidden="true" data-icon="eye-open" />
        )}
      </button>
    </div>
  );
}
