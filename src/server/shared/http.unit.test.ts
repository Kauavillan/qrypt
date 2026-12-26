import { redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testEnv } from "../../../tests/test-env";
import { AppError } from "./errors";
import { apiRoute } from "./http";

afterEach(() => {
  vi.restoreAllMocks();
});

const post = (origin: string = testEnv.APP_URL) =>
  new Request(`${testEnv.APP_URL}/api/x`, {
    method: "POST",
    headers: { origin },
  });

describe("rota da API", () => {
  it("entrega a resposta do tratador", async () => {
    const route = apiRoute(async () => Response.json({ ok: true }));

    expect(await (await route(post(), {})).json()).toEqual({ ok: true });
  });

  it("recusa outra origem sem chamar o tratador", async () => {
    const handler = vi.fn(async () => new Response());
    const response = await apiRoute(handler)(
      post("https://golpe.example"),
      {},
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: {
        code: "INVALID_ORIGIN",
        message: "Origem da requisição não permitida.",
      },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("mantém o formato, o status e os cabeçalhos do erro previsto", async () => {
    const route = apiRoute(async () => {
      throw new AppError("RATE_LIMITED", "Aguarde.", 429, {
        "Retry-After": "30",
      });
    });
    const response = await route(post(), {});

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("30");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: { code: "RATE_LIMITED", message: "Aguarde." },
    });
  });

  it("não expõe nem registra os dados de um erro inesperado", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const route = apiRoute(async () => {
      throw new Error("Failed query: insert\nparams: 123456,ana@exemplo.com.br");
    });
    const response = await route(post(), {});

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("insert");
    expect(log.mock.calls.join()).not.toMatch(/123456|ana@/);
  });

  it("registra a pilha e a causa do erro inesperado", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const route = apiRoute(async () => {
      throw new Error("Failed query: x\nparams: segredo", {
        cause: Object.assign(new Error("conexão recusada"), { code: "57P01" }),
      });
    });
    await route(post(), {});

    const { detail } = JSON.parse(log.mock.calls[0][0] as string);
    expect(detail).toContain("conexão recusada");
    expect(detail).toContain("57P01");
    expect(detail).toMatch(/\n\s+at /);
    expect(detail).not.toContain("segredo");
  });

  it("deixa passar os desvios do Next", async () => {
    const route = apiRoute(async () => redirect("/login"));

    await expect(route(post(), {})).rejects.toThrow("NEXT_REDIRECT");
  });
});
