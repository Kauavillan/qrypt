"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClassName } from "@/components/ui/button";
import { CodeStep } from "./code-step";
import {
  DetailsStep,
  type AccountDetails,
  type AccountRules,
} from "./details-step";
import { ResultScreen } from "./result-screen";

type Step =
  | { name: "details"; returning: boolean }
  | { name: "code"; waitSeconds: number; alreadySent: boolean }
  | { name: "created" };

const EMPTY: AccountDetails = {
  name: "",
  email: "",
  password: "",
  confirmation: "",
};

interface SignUpFormProps extends AccountRules {
  codeDigits: number;
  codeMinutes: number;
}

export function SignUpForm({
  codeDigits,
  codeMinutes,
  ...rules
}: SignUpFormProps) {
  const [step, setStep] = useState<Step>({ name: "details", returning: false });
  // Ficam só no navegador até o código confirmar o e-mail.
  const [details, setDetails] = useState(EMPTY);

  return (
    <div className="px-6 py-8">
      {step.name === "details" && (
        <DetailsStep
          rules={rules}
          details={details}
          focusOnMount={step.returning}
          onChange={setDetails}
          onSent={(request) =>
            setStep({
              name: "code",
              waitSeconds: request.waitSeconds,
              alreadySent: request.alreadySent,
            })
          }
        />
      )}
      {step.name === "code" && (
        <CodeStep
          account={{
            name: details.name.trim(),
            email: details.email.trim().toLowerCase(),
            password: details.password,
          }}
          codeDigits={codeDigits}
          codeMinutes={codeMinutes}
          initialWaitSeconds={step.waitSeconds}
          alreadySent={step.alreadySent}
          onCreated={() => {
            setDetails(EMPTY);
            setStep({ name: "created" });
          }}
          onBack={() => setStep({ name: "details", returning: true })}
        />
      )}
      {step.name === "created" && (
        <ResultScreen title="Conta criada">
          <p>Agora entre com o seu e-mail e a sua senha.</p>
          <Link href="/login" className={buttonClassName()}>
            Entrar
          </Link>
        </ResultScreen>
      )}
    </div>
  );
}
