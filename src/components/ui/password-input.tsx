"use client";

import { useLayoutEffect, useState, type ComponentProps } from "react";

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
        <EyeIcon closed={visible} />
      </button>
    </div>
  );
}

function EyeIcon({ closed }: { closed: boolean }) {
  return (
    <svg
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={closed ? "eye-closed" : "eye-open"}
    >
      {closed ? (
        <path d="M3 9c2 3.5 5.2 5.5 9 5.5s7-2 9-5.5M12 14.5V18M7.5 13.5 5.5 16.5M16.5 13.5l2 3" />
      ) : (
        <>
          <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}
