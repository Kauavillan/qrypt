import { postJson } from "@/features/shared/post-json";

export type CodeRequest =
  | { sent: true; waitSeconds: number; alreadySent: boolean }
  | { sent: false; code: string; message: string };

/**
 * Pede um código para o e-mail. Um pedido feito logo depois de outro também
 * conta como enviado: o código anterior continua valendo.
 */
export async function requestCode(email: string): Promise<CodeRequest> {
  const result = await postJson("/api/auth/otp", { email });
  if (result.ok) {
    const { resendAfterSeconds } = result.data as {
      resendAfterSeconds: number;
    };
    return {
      sent: true,
      waitSeconds: resendAfterSeconds,
      alreadySent: false,
    };
  }
  if (result.code === "CODE_RECENTLY_SENT") {
    return {
      sent: true,
      waitSeconds: result.retryAfterSeconds,
      alreadySent: true,
    };
  }
  return { sent: false, code: result.code, message: result.message };
}
