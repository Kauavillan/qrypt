import { useEffect, useRef } from "react";

/** Fim de um fluxo, no lugar do formulário. */
export function ResultScreen({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  // O formulário saiu da tela; o foco vai para o resultado.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-col gap-5">
      <h1 ref={heading} tabIndex={-1} className="w-fit text-3xl font-semibold">
        {title}
      </h1>
      {children}
    </div>
  );
}
