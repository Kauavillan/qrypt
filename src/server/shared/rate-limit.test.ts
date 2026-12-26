import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "./config";
import type { Database } from "./db/client";
import { rateLimits } from "./db/schema";
import { createTestDatabase } from "./db/testing";
import { consumeRateLimit, enforceRateLimit } from "./rate-limit";

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => ({ db, close } = await createTestDatabase()));
beforeEach(async () => {
  await db.delete(rateLimits);
});
afterAll(() => close());

const at = (iso: string) => ({ now: () => new Date(iso) });
const clock = at("2030-01-01T12:00:10Z");
const { limit } = config.rateLimits.otpRequest;

const consume = (target: string, options = { db, clock }) =>
  consumeRateLimit("otpRequest", target, options);

async function fill(target: string) {
  for (let call = 0; call < limit; call += 1) {
    expect(await consume(target)).toEqual({ allowed: true });
  }
}

describe("limite de requisições", () => {
  it("libera até o limite e depois recusa, informando a espera", async () => {
    await fill("ana@exemplo.com.br");

    expect(await consume("ana@exemplo.com.br")).toEqual({
      allowed: false,
      retryAfterSeconds: 3590,
    });
  });

  it("volta a liberar na janela seguinte", async () => {
    await fill("ana@exemplo.com.br");
    const later = { db, clock: at("2030-01-01T13:00:00Z") };

    expect(await consume("ana@exemplo.com.br", later)).toEqual({
      allowed: true,
    });
  });

  it("conta cada alvo e cada ação em separado", async () => {
    await fill("ana@exemplo.com.br");

    expect(await consume("bia@exemplo.com.br")).toEqual({ allowed: true });
    expect(
      await consumeRateLimit("otpVerify", "ana@exemplo.com.br", { db, clock }),
    ).toEqual({ allowed: true });
  });

  it("não abre outra cota ao mudar maiúsculas ou espaços", async () => {
    await fill("ana@exemplo.com.br");

    expect(await consume(" Ana@Exemplo.com.BR ")).toMatchObject({
      allowed: false,
    });
  });

  it("vale entre instâncias, que só compartilham o banco", async () => {
    await fill("domínio-1");

    // Módulo carregado de novo, como numa instância recém-criada da função.
    vi.resetModules();
    const other = await import("./rate-limit");

    expect(other.consumeRateLimit).not.toBe(consumeRateLimit);
    expect(
      await other.consumeRateLimit("otpRequest", "domínio-1", { db, clock }),
    ).toMatchObject({ allowed: false });
  });

  it("não passa do limite com chamadas simultâneas", async () => {
    const results = await Promise.all(
      Array.from({ length: limit * 3 }, () => consume("código-1")),
    );

    expect(results.filter((result) => result.allowed)).toHaveLength(limit);
    // Recusas não são gravadas.
    expect(await db.select().from(rateLimits)).toMatchObject([
      { count: limit },
    ]);
  });

  it("não guarda o alvo em texto", async () => {
    await consume("ana@exemplo.com.br");
    const [row] = await db.select().from(rateLimits);

    expect(row.key).toMatch(/^otpRequest:[\w-]{43}$/);
    expect(row.expiresAt).toEqual(new Date("2030-01-01T13:00:00Z"));
  });

  it("lança 429 com Retry-After", async () => {
    await fill("ana@exemplo.com.br");

    await expect(
      enforceRateLimit("otpRequest", "ana@exemplo.com.br", { db, clock }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      headers: { "Retry-After": "3590" },
    });
  });

  it("não libera quando o banco falha", async () => {
    const broken = await createTestDatabase();
    await broken.close();

    await expect(
      consume("ana@exemplo.com.br", { db: broken.db, clock }),
    ).rejects.toThrow();
  });
});
