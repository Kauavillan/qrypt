import type { DomainSummary } from "@/server/modules/iam";

export type DomainSituation = Pick<
  DomainSummary,
  "status" | "statusReason" | "ownershipVerified"
>;

interface DomainCopy {
  /** O motivo do estado, em linguagem simples. */
  situation: string;
  /** Texto do link para a próxima ação disponível. */
  action: string;
}

function describeRejected({ statusReason }: DomainSituation): DomainCopy {
  switch (statusReason) {
    case "TOKEN_EXPIRED":
      return {
        situation: "O token venceu antes de o registro ser encontrado",
        action: "Gerar novo token",
      };
    case "REPUTATION":
      return {
        situation: "Reprovado na análise de reputação",
        action: "Ver motivo",
      };
    default:
      return { situation: "Domínio rejeitado", action: "Ver detalhes" };
  }
}

export function describeDomain(domain: DomainSituation): DomainCopy {
  switch (domain.status) {
    case "PENDING":
      return domain.ownershipVerified
        ? {
            situation: "Registro encontrado. Aguardando a análise de reputação",
            action: "Ver detalhes",
          }
        : { situation: "Aguardando o registro TXT", action: "Ver instruções" };
    case "ACTIVE":
      return {
        situation: "Posse e reputação aprovadas",
        action: "Ver registro",
      };
    case "SUSPENDED":
      return domain.ownershipVerified
        ? {
            situation:
              "Registro encontrado de novo. QR codes bloqueados até a análise de reputação",
            action: "Ver detalhes",
          }
        : {
            situation: "Registro TXT não encontrado. QR codes bloqueados",
            action: "Publicar de novo",
          };
    case "REJECTED":
      return describeRejected(domain);
  }
}
