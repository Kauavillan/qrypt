import { describe, expect, it } from "vitest";
import { checkOwnership } from "./check-ownership";
import type { DnsResolver, DnsTxtResult } from "./ports";

const TOKEN = "token-da-conta";

const found = (...records: string[]): DnsTxtResult => ({
  kind: "found",
  records,
  dnssecValidated: true,
});
const proof = found(`qrypt=${TOKEN}`);

/** Porta simulada: responde o resultado dado e anota o nome consultado. */
function resolver(result: DnsTxtResult, queried: string[] = []): DnsResolver {
  return {
    label: "simulado",
    resolveTxt: async (name) => {
      queried.push(name);
      return { result, raw: null, durationMs: 0 };
    },
  };
}

function check(doh: DnsTxtResult[], authoritative: DnsTxtResult = proof) {
  return checkOwnership(
    { hostname: "exemplo.com.br", token: TOKEN },
    {
      doh: doh.map((result) => resolver(result)),
      authoritative: resolver(authoritative),
    },
  );
}

describe("posse do domínio por DNS", () => {
  it("vale quando os dois resolvedores retornam o token", async () => {
    await expect(check([proof, proof])).resolves.toMatchObject({
      dohProven: true,
    });
  });

  it.each<[string, DnsTxtResult]>([
    ["não encontra o registro", { kind: "not_found" }],
    ["falha", { kind: "error", reason: "SERVFAIL" }],
    ["retorna o token de outra conta", found("qrypt=token-de-outra-conta")],
  ])("não vale quando um dos resolvedores %s", async (_, result) => {
    for (const doh of [
      [proof, result],
      [result, proof],
    ]) {
      await expect(check(doh)).resolves.toMatchObject({ dohProven: false });
    }
  });

  it("não vale sem nenhum resolvedor, mesmo com a consulta autoritativa", async () => {
    await expect(check([])).resolves.toMatchObject({
      dohProven: false,
      authoritativeFound: true,
    });
  });

  it("consulta o registro do hostname", async () => {
    const queried: string[] = [];
    await checkOwnership(
      { hostname: "exemplo.com.br", token: TOKEN },
      {
        doh: [resolver(proof, queried)],
        authoritative: resolver(proof, queried),
      },
    );
    expect(queried).toEqual([
      "_qrypt.exemplo.com.br",
      "_qrypt.exemplo.com.br",
    ]);
  });
});
