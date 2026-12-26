import { useId, type ComponentProps } from "react";
import { StatusIcon } from "./status-icon";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Fonte monoespaçada, para domínios, endereços e tokens. */
  mono?: boolean;
};

/** Campo de texto com rótulo, dica e erro. `className` posiciona o conjunto. */
export function Field({
  label,
  hint,
  error,
  mono = false,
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

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={inputId} className="font-semibold">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy || undefined}
        className={`min-h-12 w-full rounded-lg border border-control bg-white px-4 text-brand placeholder:text-muted aria-invalid:border-blocked ${mono ? "font-mono" : ""}`}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          className="flex items-center gap-2 text-sm font-semibold text-blocked"
        >
          <StatusIcon name="cross" />
          {error}
        </p>
      )}
    </div>
  );
}
