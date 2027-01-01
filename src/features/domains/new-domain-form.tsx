"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Field } from "@/components/ui/field";
import { postJson } from "@/features/shared/post-json";

/** Recusas que dizem respeito ao que foi digitado. */
const FIELD_ERRORS = new Set([
  "INVALID_HOSTNAME",
  "INVALID_REQUEST",
  "DOMAIN_ALREADY_REGISTERED",
]);

export function NewDomainForm() {
  const router = useRouter();
  const [hostname, setHostname] = useState("");
  const [pending, setPending] = useState(false);
  const [fieldError, setFieldError] = useState<string>();
  /** Falha que não é do campo, como falta de conexão. */
  const [formError, setFormError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);

  function refuse(message: string) {
    setFieldError(message);
    input.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setFieldError(undefined);
    setFormError(undefined);
    if (!hostname.trim()) return refuse("Informe o domínio.");

    setPending(true);
    const result = await postJson("/api/domains", { hostname });
    // O botão segue ocupado até a tela das instruções abrir.
    if (result.ok) {
      const domain = result.data as { id: string };
      // Descarta as telas guardadas: voltando, a lista precisa do domínio novo.
      router.refresh();
      return router.push(`/dominios/${domain.id}`);
    }
    if (result.code === "UNAUTHENTICATED") {
      return window.location.replace("/login");
    }
    setPending(false);
    if (FIELD_ERRORS.has(result.code)) refuse(result.message);
    else setFormError(result.message);
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5"
    >
      <Field
        ref={input}
        mono
        label="Domínio"
        name="hostname"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        inputMode="url"
        placeholder="exemplo.com.br"
        hint="Só o nome, sem https:// nem caminho."
        readOnly={pending}
        value={hostname}
        error={fieldError}
        onChange={(event) => {
          setHostname(event.target.value);
          setFieldError(undefined);
          setFormError(undefined);
        }}
      />
      {formError && <ErrorMessage>{formError}</ErrorMessage>}
      <Button type="submit" pending={pending} className="self-start">
        {pending ? "Cadastrando…" : "Cadastrar e ver o registro"}
      </Button>
    </form>
  );
}
