export type ApiResult =
  | { ok: true; data: unknown }
  | { ok: false; code: string; message: string; retryAfterSeconds: number };

interface ErrorBody {
  error: { code: string; message: string };
}

/** Envia JSON à API e devolve o resultado, sem nunca lançar erro. */
export async function postJson(url: string, body: object): Promise<ApiResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) {
      const data: unknown =
        response.status === 204 ? null : await response.json();
      return { ok: true, data };
    }
    const { error } = (await response.json()) as ErrorBody;
    return {
      ok: false,
      code: error.code,
      message: error.message,
      retryAfterSeconds: Number(response.headers.get("Retry-After")) || 0,
    };
  } catch {
    // Sem conexão, ou uma resposta que não veio da própria API.
    return {
      ok: false,
      code: "UNAVAILABLE",
      message: "Não foi possível concluir. Tente novamente em instantes.",
      retryAfterSeconds: 0,
    };
  }
}
