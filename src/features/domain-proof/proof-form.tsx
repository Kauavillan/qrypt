"use client";

import { startTransition, useActionState, useState } from "react";
import { proofAction, type ProofState } from "./actions";
import { ProofResult } from "./proof-result";

const initialState: ProofState = { hostname: "", token: "" };

const input =
  "min-h-11 w-full rounded-md border border-divider bg-white px-3 font-mono text-sm";
const button =
  "min-h-11 rounded-md border border-brand px-4 font-semibold disabled:opacity-50";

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
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Hostname
          <input
            className={input}
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            placeholder="exemplo.com.br"
            autoCapitalize="none"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Token
          <input
            className={input}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="gere um novo ou cole um já publicado"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Chave de acesso (só na página publicada)
          <input
            className={input}
            type="password"
            value={accessKey}
            onChange={(e) => setAccessKey(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={button}
            disabled={pending}
            onClick={() => run("generate")}
          >
            1. Gerar token
          </button>
          <button
            type="submit"
            className={`${button} bg-brand text-white`}
            disabled={pending}
          >
            2. Consultar DNS e gravar
          </button>
          <button
            type="button"
            className={button}
            disabled={pending}
            onClick={() => run("list")}
          >
            Ver últimas gravações
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {pending ? <p>Consultando…</p> : <ProofResult state={state} />}
      </div>
    </div>
  );
}
