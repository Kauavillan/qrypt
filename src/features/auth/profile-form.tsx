"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Field } from "@/components/ui/field";
import { StatusIcon } from "@/components/ui/status-icon";
import { patchJson } from "@/features/shared/post-json";
import { hasReadableName } from "./readable-name";

interface ProfileFormProps {
  displayName: string;
  email: string;
  nameMaxLength: number;
}

export function ProfileForm({
  displayName,
  email,
  nameMaxLength,
}: ProfileFormProps) {
  const [name, setName] = useState(displayName);
  /** O nome gravado, que é o que os leitores veem. */
  const [savedName, setSavedName] = useState(displayName);
  const [pending, setPending] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [nameError, setNameError] = useState<string>();
  /** Falha que não é do campo, como falta de conexão. */
  const [formError, setFormError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);

  // Ao navegar, o Next só esconde a página: os avisos não devem reaparecer na volta.
  useLayoutEffect(
    () => () => {
      setJustSaved(false);
      setNameError(undefined);
      setFormError(undefined);
    },
    [],
  );

  function refuse(message: string) {
    setNameError(message);
    input.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setJustSaved(false);
    setNameError(undefined);
    setFormError(undefined);
    if (!hasReadableName(name)) {
      return refuse("Informe um nome com letras ou números.");
    }
    // Contado como o servidor conta, depois de juntar os espaços.
    if (name.replace(/\s+/g, " ").trim().length > nameMaxLength) {
      return refuse(`O nome pode ter no máximo ${nameMaxLength} caracteres.`);
    }

    setPending(true);
    const result = await patchJson("/api/me", { displayName: name });
    if (result.ok) {
      // O servidor pode ter ajustado os espaços do que foi digitado.
      const profile = result.data as { displayName: string };
      setName(profile.displayName);
      setSavedName(profile.displayName);
      setJustSaved(true);
    } else if (result.code === "UNAUTHENTICATED") {
      // A sessão venceu: recarrega, para nada da conta ficar na memória.
      return window.location.replace("/login");
    } else if (result.code === "INVALID_REQUEST") {
      refuse(result.message);
    } else {
      setFormError(result.message);
    }
    setPending(false);
  }

  return (
    <div className="flex flex-wrap items-start gap-10">
      <div className="flex min-w-0 flex-[999_1_28rem] flex-col gap-7">
        <form
          method="post"
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-5"
        >
          <Field
            ref={input}
            label="Nome ou razão social"
            name="displayName"
            autoComplete="name"
            // Sem `maxLength`, que cortaria um texto colado sem avisar.
            hint={`Até ${nameMaxLength} caracteres.`}
            // O que está sendo enviado não muda no meio do envio.
            readOnly={pending}
            value={name}
            error={nameError}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(undefined);
              setFormError(undefined);
              setJustSaved(false);
            }}
          />
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button type="submit" pending={pending}>
              {pending ? "Salvando…" : "Salvar"}
            </Button>
            {/* Sempre presente, para o leitor de tela anunciar o que entrar. */}
            <p role="status" className="flex items-center gap-2 font-semibold">
              {justSaved && (
                <>
                  <StatusIcon name="info" />
                  Nome salvo.
                </>
              )}
            </p>
          </div>
        </form>
        <dl className="flex flex-col gap-1">
          <dt className="font-semibold">E-mail</dt>
          <dd className="wrap-anywhere">{email}</dd>
          <dd className="text-sm text-muted">
            É o e-mail usado para entrar e não pode ser alterado.
          </dd>
        </dl>
      </div>
      <section
        aria-labelledby="reader-preview"
        className="flex min-w-0 flex-[1_1_20rem] flex-col gap-4 rounded-lg border border-divider bg-white p-6"
      >
        <h2 id="reader-preview" className="text-lg font-semibold">
          O que o leitor vai ver
        </h2>
        <dl className="flex flex-col gap-1">
          <dt className="text-sm text-muted">Nome informado pelo emissor</dt>
          <dd className="text-lg font-semibold wrap-anywhere">{savedName}</dd>
        </dl>
        <p className="text-sm text-muted">O QRypt não confere este nome.</p>
      </section>
    </div>
  );
}
