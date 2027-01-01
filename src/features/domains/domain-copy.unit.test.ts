import { describe, expect, it } from "vitest";
import { describeDomain, type DomainSituation } from "./domain-copy";

const pending: DomainSituation = {
  status: "PENDING",
  statusReason: null,
  ownershipVerified: false,
};

describe("situação do domínio em linguagem simples", () => {
  it.each<[DomainSituation, string, string]>([
    [pending, "Aguardando o registro TXT", "Ver instruções"],
    [
      { ...pending, ownershipVerified: true },
      "Registro encontrado. Aguardando a análise de reputação",
      "Ver detalhes",
    ],
    [
      { ...pending, status: "ACTIVE", ownershipVerified: true },
      "Posse e reputação aprovadas",
      "Ver registro",
    ],
    [
      { ...pending, status: "SUSPENDED" },
      "Registro TXT não encontrado. QR codes bloqueados",
      "Publicar de novo",
    ],
    [
      { ...pending, status: "SUSPENDED", ownershipVerified: true },
      "Registro encontrado de novo. QR codes bloqueados até a análise de reputação",
      "Ver detalhes",
    ],
    [
      { ...pending, status: "REJECTED", statusReason: "TOKEN_EXPIRED" },
      "O token venceu antes de o registro ser encontrado",
      "Gerar novo token",
    ],
    [
      { ...pending, status: "REJECTED", statusReason: "REPUTATION" },
      "Reprovado na análise de reputação",
      "Ver motivo",
    ],
    [
      { ...pending, status: "REJECTED" },
      "Domínio rejeitado",
      "Ver detalhes",
    ],
  ])("%o", (domain, situation, action) => {
    expect(describeDomain(domain)).toEqual({ situation, action });
  });

  it("não afirma aprovação sem o domínio estar ativo, nem que o site é seguro", () => {
    const statuses = ["PENDING", "ACTIVE", "SUSPENDED", "REJECTED"] as const;
    const reasons = [null, "TOKEN_EXPIRED", "REPUTATION"] as const;
    const every = statuses.flatMap((status) =>
      reasons.flatMap((statusReason) =>
        [false, true].map((ownershipVerified) => ({
          status,
          statusReason,
          ownershipVerified,
        })),
      ),
    );

    for (const domain of every) {
      const { situation, action } = describeDomain(domain);
      expect(`${situation} ${action}`).not.toMatch(/segur/i);
      if (domain.status !== "ACTIVE")
        expect(situation).not.toMatch(/aprovad|verificad/i);
    }
  });
});
