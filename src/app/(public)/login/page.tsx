import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/login-form";
import { ResetOnHide } from "@/features/shared/reset-on-hide";

export const metadata: Metadata = { title: "Entrar | QRypt" };

export default function LoginPage() {
  return (
    <ResetOnHide>
      <LoginForm />
    </ResetOnHide>
  );
}
