import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DomainDetail } from "@/server/modules/iam";
import { DomainDetailView } from "./domain-detail";
import { DomainList } from "./domain-list";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

const pending: DomainDetail = {
  id: "3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11",
  hostname: "exemplo.com.br",
  status: "PENDING",
  statusReason: null,
  ownershipVerified: false,
  tokenExpiresAt: new Date("2026-03-08T12:00:00.000Z"),
  record: { name: "_qrypt.exemplo.com.br", value: "qrypt=abc123" },
};

/** O texto visível, sem as marcações que o React intercala. */
const textOf = (markup: string) =>
  markup.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const detail = (changes: Partial<DomainDetail> = {}) =>
  renderToStaticMarkup(<DomainDetailView domain={{ ...pending, ...changes }} />);

describe("instruções do domínio", () => {
  it("mostra o registro, os botões de copiar, a validade e o aviso", () => {
    const markup = detail();
    const text = textOf(markup);

    expect(text).toContain("TXT");
    expect(text).toContain("_qrypt.exemplo.com.br");
    expect(text).toContain("qrypt=abc123");
    expect(markup).toContain('aria-label="Copiar nome"');
    expect(markup).toContain('aria-label="Copiar valor"');
    // O prazo aparece no horário de Brasília, três horas antes de UTC.
    expect(text).toContain("8 de março de 2026 às 09:00");
    expect(text).toContain("acrescentam o domínio ao campo Nome");
    expect(text).not.toMatch(/Gerar novo token|Verificar agora/);
  });

  it("só oferece token novo a quem teve o token vencido", () => {
    const rejected = {
      status: "REJECTED",
      tokenExpiresAt: null,
      record: null,
    } as const;

    const expired = textOf(
      detail({ ...rejected, statusReason: "TOKEN_EXPIRED" }),
    );
    const reproved = textOf(
      detail({ ...rejected, statusReason: "REPUTATION" }),
    );

    expect(expired).toContain("Gerar novo token");
    expect(expired).not.toContain("qrypt=");
    expect(reproved).toContain("malicioso");
    expect(reproved).not.toMatch(/Gerar novo token|qrypt=/);
  });

  it("pede que o registro de um domínio ativo continue publicado", () => {
    const text = textOf(
      detail({
        status: "ACTIVE",
        ownershipVerified: true,
        tokenExpiresAt: null,
      }),
    );

    expect(text).toContain("Mantenha este registro publicado");
    expect(text).toContain("Se ele sumir, os QR codes são bloqueados");
    // O pedido aparece uma vez só.
    expect(text.match(/Mantenha/g)).toHaveLength(1);
    expect(text).not.toMatch(/vale até|não está disponível|segur/i);
  });

  it("não trata o domínio suspenso como um cadastro novo", () => {
    const text = textOf(
      detail({ status: "SUSPENDED", tokenExpiresAt: null }),
    );

    expect(text).toContain("Publique o registro de novo");
    expect(text).toContain(
      "Publique este registro de novo no painel DNS de exemplo.com.br",
    );
    expect(text).toContain("Os QR codes continuam bloqueados");
    expect(text).not.toMatch(/Comprove que o domínio é seu|se ele sumir/i);
  });

  it("anuncia a quem usa leitor de tela quando a situação muda", () => {
    expect(detail()).toMatch(
      /role="status"[^>]*>.*Pendente.*Aguardando o registro TXT/,
    );
  });
});

describe("lista de domínios", () => {
  it("mostra o estado, o motivo e a próxima ação de cada domínio", () => {
    const markup = renderToStaticMarkup(<DomainList domains={[pending]} />);
    const text = textOf(markup);

    expect(text).toContain("exemplo.com.br");
    expect(text).toContain("Pendente");
    expect(text).toContain("Aguardando o registro TXT");
    expect(text).toContain("Ver instruções de exemplo.com.br");
    expect(markup).toContain(`href="/dominios/${pending.id}"`);
  });

  it("avisa quando não há nenhum", () => {
    const markup = renderToStaticMarkup(<DomainList domains={[]} />);

    expect(markup).toContain("Você ainda não cadastrou nenhum domínio.");
    expect(markup).not.toContain("<table");
  });
});
