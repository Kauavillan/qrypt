"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Field } from "@/components/ui/field";
import { postJson } from "@/features/shared/post-json";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  /** Recusa que não é de um campo só, como e-mail ou senha incorretos. */
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setFormError(undefined);
    const address = email.trim().toLowerCase();
    const missing = {
      email: address ? undefined : "Informe seu e-mail.",
      password: password ? undefined : "Informe sua senha.",
    };
    setErrors(missing);
    if (missing.email) return emailInput.current?.focus();
    if (missing.password) return passwordInput.current?.focus();

    setPending(true);
    const result = await postJson("/api/auth/session", {
      email: address,
      password,
    });
    // O botão segue ocupado até a página mudar. `replace` tira o login do
    // histórico, e a carga completa descarta o que era de outra conta.
    if (result.ok) return window.location.replace("/dominios");
    setPending(false);
    setFormError(result.message);
    // Só uma senha recusada é apagada; nas outras falhas ela pode ser reenviada.
    if (result.code === "INVALID_CREDENTIALS") setPassword("");
    passwordInput.current?.focus();
  }

  return (
    // `post` impede que a senha vá para o endereço antes de a página carregar.
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5 px-6 py-8"
    >
      <h1 className="text-3xl font-semibold">Entrar</h1>
      <Field
        ref={emailInput}
        label="E-mail"
        type="email"
        name="email"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="voce@exemplo.com.br"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setErrors({});
          setFormError(undefined);
        }}
        error={errors.email}
      />
      <Field
        ref={passwordInput}
        label="Senha"
        type="password"
        name="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setErrors({});
          setFormError(undefined);
        }}
        error={errors.password}
      />
      {formError && <ErrorMessage>{formError}</ErrorMessage>}
      <Button type="submit" pending={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      <p className="flex flex-wrap items-center gap-x-2">
        Ainda não tem conta?
        <Link href="/cadastro" className={buttonClassName("link")}>
          Criar conta
        </Link>
      </p>
    </form>
  );
}
