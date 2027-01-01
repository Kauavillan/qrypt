import type { Metadata } from "next";
import { ResetOnHide } from "@/features/shared/reset-on-hide";
import { SignUpForm } from "@/features/auth/signup-form";
import { config } from "@/server/shared/config";

export const metadata: Metadata = { title: "Criar conta | QRypt" };

export default function SignUpPage() {
  const { otp, account, password } = config;
  return (
    <ResetOnHide>
      <SignUpForm
        codeDigits={otp.digits}
        codeMinutes={otp.ttlMs / 60_000}
        nameMaxLength={account.displayNameMaxLength}
        passwordMinLength={password.minLength}
        passwordMaxLength={password.maxLength}
      />
    </ResetOnHide>
  );
}
