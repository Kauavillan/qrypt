import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "@/server/shared/config";
import { resendEmailSender } from "./resend-email-sender";

const sender = resendEmailSender({
  apiKey: "chave-de-teste",
  from: "QRypt <acesso@exemplo.com.br>",
  appUrl: "https://qrypt.exemplo.com.br",
});

/** Simula a API do Resend e devolve o que foi pedido a ela. */
function stubApi(response: () => Response | Promise<Response>) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => response());
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("envio do código pelo Resend", () => {
  it("manda um e-mail em HTML e texto para o endereço informado", async () => {
    const fetch = stubApi(() => Response.json({ id: "1" }));
    const timeout = vi.spyOn(AbortSignal, "timeout");

    await sender.sendOtp("ana@exemplo.com.br", "042917");

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe(
      "Bearer chave-de-teste",
    );
    // A chamada desiste sozinha depois do tempo limite.
    expect(timeout).toHaveBeenCalledWith(config.email.timeoutMs);
    expect(init?.signal).toBe(timeout.mock.results[0].value);

    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      from: "QRypt <acesso@exemplo.com.br>",
      to: ["ana@exemplo.com.br"],
    });
    expect(body.text).toContain("042917");
    expect(body.text).toContain("10 minutos");
    // O assunto aparece em notificações, então não leva o código.
    expect(body.subject).not.toContain("042917");
    expect(body.html).toContain(">042917</p>");
    expect(body.html).toContain(
      "https://qrypt.exemplo.com.br/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2",
    );
  });

  it("avisa quem já tem conta, sem código nenhum", async () => {
    const fetch = stubApi(() => Response.json({ id: "1" }));

    await sender.sendAccountExists("ana@exemplo.com.br");

    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ to: ["ana@exemplo.com.br"] });
    expect(body.subject).toBe("Você já tem uma conta no QRypt");
    expect(body.text).not.toMatch(/\d{6}/);
  });

  it("falha quando a API recusa, sem repetir dados do pedido", async () => {
    stubApi(() =>
      Response.json(
        { message: "not allowed to send to ana@exemplo.com.br" },
        { status: 403 },
      ),
    );

    const failure = await sender
      .sendOtp("ana@exemplo.com.br", "042917")
      .catch((error: Error) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("Resend respondeu 403");
  });

  it("falha quando a API não responde", async () => {
    stubApi(() =>
      Promise.reject(new DOMException("tempo esgotado", "TimeoutError")),
    );

    await expect(
      sender.sendOtp("ana@exemplo.com.br", "042917"),
    ).rejects.toThrow("tempo esgotado");
  });
});
