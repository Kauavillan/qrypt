import { describe, expect, it } from "vitest";
import { testEnv } from "../../../tests/test-env";
import { getEnv, parseEnv } from "./env";

const OPTIONAL = new Set(["PROOF_ACCESS_KEY", "DATABASE_URL_UNPOOLED"]);
const required = Object.keys(testEnv).filter((name) => !OPTIONAL.has(name));

describe("variáveis de ambiente", () => {
  it("aceita o ambiente completo", () => {
    expect(() => parseEnv(testEnv)).not.toThrow();
  });

  it.each(required)("recusa a falta de %s", (name) => {
    expect(() => parseEnv({ ...testEnv, [name]: undefined })).toThrow(name);
  });

  it.each([
    ["CRON_SECRET", testEnv.JWT_SECRET],
    ["OTP_HMAC_SECRET", testEnv.JWT_SECRET],
    ["QR_SIGNING_KEYS", JSON.stringify({ "1": testEnv.JWT_SECRET })],
  ])("recusa em %s um segredo já usado", (name, value) => {
    expect(() => parseEnv({ ...testEnv, [name]: value })).toThrow(name);
  });

  it.each(["APP_URL", "VERIFIER_URL"])(
    "recusa http fora da própria máquina em %s",
    (name) => {
      const source = { ...testEnv, [name]: "http://exemplo.com.br" };
      expect(() => parseEnv(source)).toThrow(name);
    },
  );

  it.each([
    ["JWT_SECRET", "segredo-curto"],
    ["QR_SIGNING_KEYS", '{"1": segredo-em-json-quebrado}'],
  ])("não expõe o valor de %s na mensagem de erro", (name, value) => {
    expect(() => parseEnv({ ...testEnv, [name]: value })).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining("segredo"),
      }),
    );
  });

  it("os testes só enxergam o ambiente falso", () => {
    expect(getEnv().DATABASE_URL).toBe(testEnv.DATABASE_URL);
    expect(process.env).toMatchObject(testEnv);
  });
});
