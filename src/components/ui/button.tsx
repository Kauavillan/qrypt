import type { ComponentProps } from "react";

export const BUTTON_VARIANTS = {
  primary: "border-brand bg-brand px-5 text-white",
  secondary: "border-control bg-white px-5 text-brand",
  /** Ação secundária com aparência de link. */
  link: "border-transparent bg-white px-1 text-brand underline",
} as const;

type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof BUTTON_VARIANTS;
  /**
   * Indisponível por um momento, como num envio em andamento: ignora cliques
   * sem tirar o foco do botão.
   */
  pending?: boolean;
};

/** A aparência de um botão, também para um link que precise parecer um. */
export function buttonClassName(
  variant: keyof typeof BUTTON_VARIANTS = "primary",
) {
  return `inline-flex min-h-12 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg border font-semibold not-disabled:hover:underline disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-70 ${BUTTON_VARIANTS[variant]}`;
}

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
      className={`${buttonClassName(variant)} ${className}`}
      {...props}
    />
  );
}
