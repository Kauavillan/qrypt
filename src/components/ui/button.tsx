import type { ComponentProps } from "react";

export const BUTTON_VARIANTS = {
  primary: "border-brand bg-brand text-white",
  secondary: "border-control bg-white text-brand",
} as const;

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  /** Envio em andamento: ignora cliques sem tirar o foco do botão. */
  pending?: boolean;
};

/** `className` serve só para posicionar o botão, não para mudar a aparência. */
export function Button({
  variant = "primary",
  type = "button",
  className = "",
  pending = false,
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-disabled={pending || undefined}
      // Cancelar o clique também impede o envio do formulário.
      onClick={pending ? (event) => event.preventDefault() : onClick}
      className={`inline-flex min-h-12 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg border px-5 font-semibold enabled:hover:underline disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
