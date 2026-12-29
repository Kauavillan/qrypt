import "server-only";

export interface EmailSender {
  sendOtp(to: string, code: string): Promise<void>;
  /** Avisa quem pediu um cadastro com um e-mail que já tem conta. */
  sendAccountExists(to: string): Promise<void>;
}
