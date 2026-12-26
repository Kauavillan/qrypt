import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProofResult } from "./proof-result";

const render = (dohProven: boolean) =>
  renderToStaticMarkup(
    <ProofResult
      state={{
        hostname: "exemplo.com.br",
        token: "token",
        output: {},
        verdict: { dohProven, authoritativeFound: true, database: "saved" },
      }}
    />,
  );

describe("ProofResult", () => {
  it("não usa verde sem a posse comprovada", () => {
    expect(render(false)).not.toContain("verified");
  });

  it("usa verde só na linha da posse comprovada", () => {
    expect(render(true).match(/text-verified/g)).toHaveLength(1);
  });
});
