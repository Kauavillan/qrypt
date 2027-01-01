import { afterEach, describe, expect, it, vi } from "vitest";
import { patchJson, postJson } from "./post-json";

afterEach(() => vi.unstubAllGlobals());

const answer = (response: () => Response) => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => response());
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

describe.each([
  ["POST", postJson],
  ["PATCH", patchJson],
])("envio por %s", (method, send) => {
  it("manda o corpo em JSON com o método certo", async () => {
    const fetch = answer(() => Response.json({ id: 1 }));

    const result = await send("/api/exemplo", { nome: "Ana" });

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    expect(fetch).toHaveBeenCalledWith("/api/exemplo", {
      method,
      headers: { "Content-Type": "application/json" },
      body: '{"nome":"Ana"}',
    });
  });

  it("devolve o código e a mensagem de uma recusa", async () => {
    const error = { code: "UNAUTHENTICATED", message: "Entre para continuar." };
    answer(() => Response.json({ error }, { status: 401 }));

    expect(await send("/api/exemplo", {})).toMatchObject({
      ok: false,
      ...error,
    });
  });

  it("não lança erro quando não há conexão", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));

    expect(await send("/api/exemplo", {})).toMatchObject({
      ok: false,
      code: "UNAVAILABLE",
    });
  });
});
