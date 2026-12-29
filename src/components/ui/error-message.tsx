import { StatusIcon } from "./status-icon";

/** Erro com cor, ícone e texto, anunciado pelo leitor de tela ao aparecer. */
export function ErrorMessage({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      id={id}
      role="alert"
      className="flex items-center gap-2 text-sm font-semibold text-blocked"
    >
      <StatusIcon name="cross" />
      {children}
    </p>
  );
}
