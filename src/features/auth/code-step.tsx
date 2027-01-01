import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Field } from "@/components/ui/field";
import { StatusIcon } from "@/components/ui/status-icon";
import { postJson } from "@/features/shared/post-json";
import { requestCode } from "./request-code";

/** Continua verdadeiro depois que o reenvio volta a ser permitido. */
const ALREADY_SENT =
  "Um e-mail foi enviado há pouco. Confira a sua caixa de entrada.";
const RESENT = "Enviamos um novo e-mail. Um código anterior deixou de valer.";

interface CodeStepProps {
  /** Vai junto com o código: a conta só é gravada quando ele confere. */
  account: { name: string; email: string; password: string };
  codeDigits: number;
  codeMinutes: number;
  initialWaitSeconds: number;
  alreadySent: boolean;
  onCreated(): void;
  onBack(): void;
}

export function CodeStep({
  account,
  codeDigits,
  codeMinutes,
  initialWaitSeconds,
  alreadySent,
  onCreated,
  onBack,
}: CodeStepProps) {
  const { email } = account;
  const [code, setCode] = useState("");
  /** Problema no código digitado, mostrado no campo. */
  const [fieldError, setFieldError] = useState<string>();
  /** Falha que não é do código, como falta de conexão ou excesso de pedidos. */
  const [formError, setFormError] = useState<string>();
  const [notice, setNotice] = useState(alreadySent ? ALREADY_SENT : "");
  const [wait, setWait] = useState(initialWaitSeconds);
  const [resendAt, setResendAt] = useState(
    () => Date.now() + initialWaitSeconds * 1000,
  );
  const [pending, setPending] = useState<"confirm" | "resend">();
  const input = useRef<HTMLInputElement>(null);
  const waitId = useId();
  const noticeId = useId();
  // Enquanto há um pedido em andamento, nenhuma outra ação é aceita.
  const busy = pending !== undefined;

  useEffect(() => input.current?.focus(), []);

  // O tempo restante vem do relógio: em segundo plano, como ao abrir o e-mail no
  // celular, os temporizadores atrasam ou param.
  useEffect(() => {
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setWait(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  function clearMessages() {
    setFieldError(undefined);
    setFormError(undefined);
    setNotice("");
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    clearMessages();
    if (code.length < codeDigits) {
      setFieldError(`Informe os ${codeDigits} dígitos do código.`);
      input.current?.focus();
      return;
    }
    setPending("confirm");
    const result = await postJson("/api/auth/account", { ...account, code });
    setPending(undefined);
    if (result.ok) return onCreated();
    // Só um código recusado é apagado; nas outras falhas ele continua valendo.
    if (result.code === "INVALID_CODE") {
      setFieldError(result.message);
      setCode("");
    } else {
      setFormError(result.message);
    }
    input.current?.focus();
  }

  async function resend() {
    setPending("resend");
    clearMessages();
    const request = await requestCode(email);
    setPending(undefined);
    if (!request.sent) return setFormError(request.message);
    setWait(request.waitSeconds);
    setResendAt(Date.now() + request.waitSeconds * 1000);
    setCode("");
    setNotice(request.alreadySent ? ALREADY_SENT : RESENT);
    input.current?.focus();
  }

  return (
    <form
      method="post"
      noValidate
      onSubmit={confirm}
      className="flex flex-col gap-5"
    >
      <h1 className="text-3xl font-semibold">
        Confirme seu <span className="whitespace-nowrap">e-mail</span>
      </h1>
      <p>
        Enviamos um e-mail para{" "}
        <strong className="wrap-anywhere">{email}</strong>. Se ele ainda não tem
        conta, a mensagem traz um código de {codeDigits} dígitos; se já tem, é um
        aviso para entrar com a senha.
      </p>
      <Field
        ref={input}
        code
        label="Código de uso único"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder={"0".repeat(codeDigits)}
        hint={`O código expira em ${codeMinutes} minutos.`}
        value={code}
        onChange={(event) => {
          setCode(event.target.value.replace(/\D/g, "").slice(0, codeDigits));
          setFieldError(undefined);
          setFormError(undefined);
        }}
        error={fieldError}
        // O aviso já presente ao chegar é lido junto com o campo.
        aria-describedby={notice ? noticeId : undefined}
      />
      <Button type="submit" pending={busy}>
        {pending === "confirm" ? "Conferindo…" : "Criar conta"}
      </Button>
      {formError && <ErrorMessage>{formError}</ErrorMessage>}
      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="link"
          pending={busy || wait > 0}
          aria-describedby={wait > 0 ? waitId : undefined}
          onClick={resend}
        >
          {pending === "resend" ? "Reenviando…" : "Reenviar código"}
        </Button>
        <Button variant="link" pending={busy} onClick={onBack}>
          Corrigir os dados
        </Button>
      </div>
      {/* Fora de regiões anunciadas: a contagem não é lida a cada segundo. */}
      {wait > 0 && (
        <p id={waitId} className="text-sm text-muted">
          Você poderá reenviar em {wait} s.
        </p>
      )}
      {/* Sempre presente, para o leitor de tela perceber quando o texto muda. */}
      <p
        id={noticeId}
        role="status"
        className="flex items-center gap-2 text-sm text-muted"
      >
        {notice && (
          <>
            <StatusIcon name="info" />
            {notice}
          </>
        )}
      </p>
    </form>
  );
}
