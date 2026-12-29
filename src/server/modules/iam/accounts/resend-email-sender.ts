import "server-only";
import { config } from "@/server/shared/config";
import { type EmailContent, renderEmail } from "./email-layout";
import type { EmailSender } from "./email-sender";

const ENDPOINT = "https://api.resend.com/emails";

export function resendEmailSender({
  apiKey,
  from,
  appUrl,
}: {
  apiKey: string;
  from: string;
  /** Endereço do sistema, de onde o e-mail carrega as fontes. */
  appUrl: string;
}): EmailSender {
  async function send(
    to: string,
    { subject, ...content }: EmailContent & { subject: string },
  ) {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        ...renderEmail(content, { appUrl }),
      }),
      signal: AbortSignal.timeout(config.email.timeoutMs),
    });
    // O corpo da resposta pode citar o endereço, então só o status é levado.
    if (!response.ok) throw new Error(`Resend respondeu ${response.status}`);
  }

  return {
    async sendOtp(to, code) {
      const minutes = config.otp.ttlMs / 60_000;
      await send(to, {
        subject: "Seu código de confirmação do QRypt",
        title: "Confirme seu e-mail",
        description: [
          "Use o código abaixo para criar a sua conta no QRypt:",
          { code },
          `Ele vale por ${minutes} minutos e só pode ser usado uma vez.`,
          "Se você não pediu este código, ignore este e-mail.",
        ],
      });
    },
    async sendAccountExists(to) {
      await send(to, {
        subject: "Você já tem uma conta no QRypt",
        title: "Você já tem uma conta",
        description: [
          "Alguém pediu para criar uma conta no QRypt com este e-mail, que já tem uma.",
          "Para acessar, entre com o seu e-mail e a sua senha.",
          "Se não foi você, ignore este e-mail.",
        ],
      });
    },
  };
}
