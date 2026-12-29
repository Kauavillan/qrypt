import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonClassName } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Field } from "@/components/ui/field";
import { requestCode, type CodeRequest } from "./request-code";

export interface AccountDetails {
  name: string;
  email: string;
  password: string;
  confirmation: string;
}

export interface AccountRules {
  nameMaxLength: number;
  passwordMinLength: number;
  passwordMaxLength: number;
}

type FieldName = keyof AccountDetails;
type Errors = Partial<Record<FieldName, string>>;

interface DetailsStepProps {
  rules: AccountRules;
  details: AccountDetails;
  /** Verdadeiro quando a pessoa voltou para corrigir os dados. */
  focusOnMount: boolean;
  onChange(details: AccountDetails): void;
  onSent(request: CodeRequest & { sent: true }): void;
}

export function DetailsStep({
  rules,
  details,
  focusOnMount,
  onChange,
  onSent,
}: DetailsStepProps) {
  const [errors, setErrors] = useState<Errors>({});
  /** Falha que não é de um campo, como falta de conexão. */
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const input = (name: FieldName) =>
    form.current?.elements.namedItem(name) as HTMLInputElement | null;

  useEffect(() => {
    if (!focusOnMount) return;
    (form.current?.elements.namedItem("name") as HTMLInputElement).focus();
  }, [focusOnMount]);

  function bind(name: FieldName) {
    return {
      name,
      // O que está sendo enviado não muda no meio do envio.
      readOnly: pending,
      value: details[name],
      error: errors[name],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        onChange({ ...details, [name]: event.target.value });
        setErrors((current) => ({ ...current, [name]: undefined }));
        setFormError(undefined);
      },
    };
  }

  function validate(): Errors {
    const { name, password, confirmation } = details;
    const { passwordMinLength, passwordMaxLength } = rules;
    const email = input("email");
    // Espaços de largura zero e afins não contam como nome.
    const visibleName = name.replace(/\p{Default_Ignorable_Code_Point}/gu, "");
    return {
      name: /[\p{L}\p{N}]/u.test(visibleName) ? undefined : "Informe seu nome.",
      email:
        email?.value && email.validity.valid
          ? undefined
          : "Informe um e-mail válido.",
      password:
        password.length < passwordMinLength
          ? `A senha precisa ter pelo menos ${passwordMinLength} caracteres.`
          : password.length > passwordMaxLength
            ? `A senha pode ter no máximo ${passwordMaxLength} caracteres.`
            : undefined,
      confirmation:
        confirmation === password ? undefined : "As senhas não são iguais.",
    };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setFormError(undefined);
    const found = validate();
    setErrors(found);
    const invalid = (Object.keys(found) as FieldName[]).find(
      (name) => found[name],
    );
    if (invalid) return input(invalid)?.focus();

    setPending(true);
    const request = await requestCode(details.email.trim().toLowerCase());
    setPending(false);
    if (request.sent) return onSent(request);
    if (request.code === "INVALID_REQUEST") {
      setErrors({ email: request.message });
    } else {
      setFormError(request.message);
    }
    input("email")?.focus();
  }

  return (
    // `post` impede que a senha vá para o endereço antes de a página carregar.
    <form
      ref={form}
      method="post"
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-5"
    >
      <h1 className="text-3xl font-semibold">Criar conta</h1>
      <Field
        {...bind("name")}
        label="Nome"
        autoComplete="name"
        maxLength={rules.nameMaxLength}
        hint="Quem lê os seus QR codes verá este nome, como informado por você."
      />
      <Field
        {...bind("email")}
        label="E-mail"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="voce@exemplo.com.br"
      />
      <Field
        {...bind("password")}
        label="Senha"
        type="password"
        autoComplete="new-password"
        hint={`Use pelo menos ${rules.passwordMinLength} caracteres.`}
      />
      <Field
        {...bind("confirmation")}
        label="Confirmar senha"
        type="password"
        autoComplete="new-password"
      />
      {formError && <ErrorMessage>{formError}</ErrorMessage>}
      <Button type="submit" pending={pending}>
        {pending ? "Enviando…" : "Continuar"}
      </Button>
      <p className="flex flex-wrap items-center gap-x-2">
        Já tem conta?
        <Link href="/login" className={buttonClassName("link")}>
          Entrar
        </Link>
      </p>
    </form>
  );
}
