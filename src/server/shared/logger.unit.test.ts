import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createLogger,
  describeError,
  redactErrorLogs,
  redactText,
} from "./logger";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const TOKEN = "Zq3_8fKd-LmN0pQrStUvWxYz1234567890abcdefgHI";
const UUID = "550e8400-e29b-41d4-a716-446655440000";

const queryError = () =>
  new DrizzleQueryError(
    "insert into otp_codes (email, code_hash) values ($1, $2)",
    ["ana@exemplo.com.br", TOKEN, "https://exemplo.com.br/p?cpf=1"],
    Object.assign(new Error("duplicate key"), {
      code: "23505",
      constraint: "otp_codes_one_open_per_email",
      detail: `Key (code_hash)=(${TOKEN}) already exists.`,
    }),
  );

describe("limpeza dos registros", () => {
  it.each([
    ["código de acesso", "código 481516 inválido", "481516"],
    [
      "JWT",
      "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123",
      "eyJ",
    ],
    ["assinatura ou token", `valor ${TOKEN} recusado`, TOKEN],
    ["chave hexadecimal", `chave ${"0a1b2c3d".repeat(8)}`, "0a1b2c3d"],
    ["cabeçalho Bearer", "Bearer re_curta123", "re_curta123"],
    ["endereço completo", "falha em postgresql://u:senha@host/db", "senha"],
    ["query relativa", `GET /verify/${UUID}?sig=abc123`, "abc123"],
    ["outra query", "GET /buscar?cpf=11122233344", "11122233344"],
    ["e-mail", "enviar para ana@exemplo.com.br", "ana@"],
    ["parâmetros de consulta", "Failed query: x\nparams: segredo", "segredo"],
  ])("remove %s", (_name, text, secret) => {
    expect(redactText(text)).not.toContain(secret);
  });

  it.each([
    UUID,
    "domains_active_requires_ownership",
    "connect ECONNREFUSED 127.0.0.1:5432",
    "verification_events_qr_code_id_created_at",
  ])("mantém o que ajuda a diagnosticar: %s", (text) => {
    expect(redactText(text)).toBe(text);
  });

  it("omite campos pelo nome", () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    createLogger("req-1").info("evento", {
      otp: 481516,
      destinationUrl: "x",
      keyVersion: 2,
    });

    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({
      otp: "[omitido]",
      destinationUrl: "[omitido]",
      keyVersion: 2,
      requestId: "req-1",
    });
  });

  it("remove as chaves do ambiente em qualquer formato", () => {
    vi.stubEnv("JWT_SECRET", "ab/cd+EF/gh+IJ/kl+MN/op+QR/st+UV=");
    vi.stubEnv("QR_SIGNING_KEYS", '{"1":"chave/um","2":"chave/dois"}');

    const text = redactText(
      "falha com ab/cd+EF/gh+IJ/kl+MN/op+QR/st+UV= e chave/dois",
    );

    expect(text).toBe("falha com [omitido] e [omitido]");
  });

  it("não perde a causa ao limpar de novo um erro já descrito", () => {
    // O logger limpa todos os campos, inclusive o que já saiu limpo.
    const text = redactText(describeError(queryError()));

    expect(text).toContain("[parâmetros omitidos]");
    expect(text).toContain("constraint: 'otp_codes_one_open_per_email'");
  });

  it("resume um erro de consulta sem os valores enviados", () => {
    const text = describeError(queryError());

    expect(text).toContain("insert into otp_codes");
    expect(text).toContain("code: '23505'");
    expect(text).toContain("constraint: 'otp_codes_one_open_per_email'");
    expect(text).toMatch(/\n\s+at /);
    expect(text).not.toMatch(/ana@|cpf|detail/);
    expect(text).not.toContain(TOKEN);
  });

  it("limpa os erros que vão direto ao console", () => {
    const error = vi.fn();
    const warn = vi.fn();
    const target = { error, warn };
    redactErrorLogs(target);

    target.error("⨯", queryError());
    target.warn(queryError());

    for (const call of [error, warn]) {
      const printed = call.mock.calls[0].map((arg) => inspect(arg)).join(" ");
      expect(printed).toContain("Failed query");
      expect(printed).not.toContain(TOKEN);
      expect(printed).not.toContain("ana@");
    }
    expect(error.mock.calls[0][0]).toBe("⨯");
  });
});
