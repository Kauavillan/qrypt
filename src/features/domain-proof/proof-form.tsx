"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { proofAction, type ProofState } from "./actions";
import { ProofResult } from "./proof-result";

const initialState: ProofState = { hostname: "", token: "" };

export function ProofForm() {
  const [state, dispatch, pending] = useActionState(proofAction, initialState);
  const [hostname, setHostname] = useState("");
  const [token, setToken] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [seenToken, setSeenToken] = useState("");

  // Um token recém-gerado preenche o campo, sem impedir que se cole outro depois.
  if (state.token !== seenToken) {
    setSeenToken(state.token);
    if (state.token) setToken(state.token);
  }

  const run = (intent: "generate" | "verify" | "list") => {
    const data = new FormData();
    data.set("intent", intent);
    data.set("hostname", hostname);
    data.set("token", token);
    data.set("accessKey", accessKey);
    startTransition(() => dispatch(data));
  };

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          run("verify");
        }}
      >
        <Field
          label="Hostname"
          mono
          value={hostname}
          onChange={(e) => setHostname(e.target.value)}
          placeholder="exemplo.com.br"
          autoCapitalize="none"
        />
        <Field
          label="Token"
          mono
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="gere ou cole um token"
        />
        <Field
          label="Chave de acesso (só na página publicada)"
          type="password"
          value={accessKey}
          onChange={(e) => setAccessKey(e.target.value)}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            pending={pending}
            onClick={() => run("generate")}
          >
            1. Gerar token
          </Button>
          <Button type="submit" pending={pending}>
            2. Consultar DNS e gravar
          </Button>
          <Button
            variant="secondary"
            pending={pending}
            onClick={() => run("list")}
          >
            Ver últimas gravações
          </Button>
        </div>
      </form>

      <div aria-live="polite">
        {pending ? <p>Consultando…</p> : <ProofResult state={state} />}
      </div>
    </div>
  );
}
