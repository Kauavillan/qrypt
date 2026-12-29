import { describe, expect, it } from "vitest";
import { generateOtpCode, hashOtpCode, matchesOtpHash } from "./otp-code";

const SECRET = "segredo-de-teste-000000000000000";

describe("código de uso único", () => {
  it("tem sempre 6 dígitos, inclusive com zeros à esquerda", () => {
    const codes = Array.from({ length: 2000 }, generateOtpCode);

    expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
    expect(codes.some((code) => code.startsWith("0"))).toBe(true);
    // Repetições são possíveis, mas quase todos devem ser diferentes.
    expect(new Set(codes).size).toBeGreaterThan(1900);
  });

  it("vira um HMAC, sem o código em texto", () => {
    const hash = hashOtpCode("ana@exemplo.com.br", "123456", SECRET);

    expect(hash).toMatch(/^[\w-]{43}$/);
    expect(hash).not.toContain("123456");
  });

  it.each<[string, string, string, string]>([
    ["outro e-mail", "bia@exemplo.com.br", "123456", SECRET],
    ["outro código", "ana@exemplo.com.br", "123457", SECRET],
    ["outro segredo", "ana@exemplo.com.br", "123456", `${SECRET}-novo`],
  ])("muda com %s", (_, email, code, secret) => {
    expect(hashOtpCode(email, code, secret)).not.toBe(
      hashOtpCode("ana@exemplo.com.br", "123456", SECRET),
    );
  });

  it("compara os valores inteiros, mesmo com tamanhos diferentes", () => {
    const hash = hashOtpCode("ana@exemplo.com.br", "123456", SECRET);

    expect(matchesOtpHash(hash, hash)).toBe(true);
    expect(matchesOtpHash(hash, `${hash.slice(0, -1)}!`)).toBe(false);
    expect(matchesOtpHash(hash, hash.slice(0, -1))).toBe(false);
    expect(matchesOtpHash(hash, "")).toBe(false);
  });
});
