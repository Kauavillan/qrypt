import { useId, type ComponentProps } from "react";
import { ErrorMessage } from "./error-message";
import { PasswordInput } from "./password-input";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Fonte monoespaçada, para domínios, endereços e tokens. */
  mono?: boolean;
  /** Dígitos grandes e espaçados, para um código de uso único. */
  code?: boolean;
};

/** Campo de texto com rótulo, dica e erro. `className` posiciona o conjunto. */
export function Field({
  label,
  hint,
  error,
  mono = false,
  code = false,
  id,
  className = "",
  ...props
}: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [props["aria-describedby"], hintId, errorId]
    .filter(Boolean)
    .join(" ");
  const Input = props.type === "password" ? PasswordInput : "input";

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={inputId} className="font-semibold">
        {label}
      </label>
      <Input
        {...props}
        id={inputId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy || undefined}
        className={`w-full rounded-lg border border-control bg-white px-4 text-brand placeholder:text-muted focus-visible:border-brand focus-visible:outline-1 focus-visible:outline-offset-0 aria-invalid:border-blocked ${code ? "min-h-15 font-mono text-3xl tracking-[0.35em]" : "min-h-12"} ${mono ? "font-mono" : ""}`}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && <ErrorMessage id={errorId}>{error}</ErrorMessage>}
    </div>
  );
}
