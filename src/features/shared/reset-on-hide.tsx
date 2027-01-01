"use client";

import { Fragment, useLayoutEffect, useState } from "react";

/**
 * Ao navegar, o Next esconde a página em vez de desmontá-la, e o estado dela
 * continua. Aqui o conteúdo recomeça do zero a cada saída, para não sobrar senha
 * digitada nem o resultado de uma visita anterior.
 */
export function ResetOnHide({ children }: { children: React.ReactNode }) {
  const [visit, setVisit] = useState(0);
  // A limpeza de um efeito de layout roda quando a página é escondida.
  useLayoutEffect(() => () => setVisit((current) => current + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
