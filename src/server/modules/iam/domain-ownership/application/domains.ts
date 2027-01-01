import "server-only";
import { z } from "zod";
import type { Clock } from "@/server/shared/clock";
import { config } from "@/server/shared/config";
import { AppError } from "@/server/shared/errors";
import { ensureOwned } from "@/server/shared/ownership";
import type { DomainStatus } from "@/server/shared/states";
import {
  currentState,
  registerDomain,
  transitionDomain,
  type DomainState,
  type DomainStatusReason,
} from "../domain/domain-state";
import { parseHostname, type HostnameRefusal } from "../domain/hostname";
import { recordName, recordValue } from "../domain/ownership";
import { generateToken } from "./generate-token";
import type { DomainRecord, DomainRepository } from "./ports";

interface DomainDeps {
  repository: DomainRepository;
  clock: Clock;
}

export interface DomainSummary {
  id: string;
  hostname: string;
  status: DomainStatus;
  statusReason: DomainStatusReason | null;
  ownershipVerified: boolean;
}

export interface DomainDetail extends DomainSummary {
  /** Só enquanto o token ainda tem prazo para ser comprovado. */
  tokenExpiresAt: Date | null;
  /** O que publicar no DNS. Um domínio rejeitado não tem. */
  record: { name: string; value: string } | null;
}

const REFUSALS: Record<HostnameRefusal, string> = {
  ip: "Informe um nome de domínio, não um endereço IP.",
  localhost: "O endereço localhost não pode ser cadastrado.",
  "public-suffix":
    "Este é um sufixo compartilhado. Informe o seu domínio, como exemplo.com.br.",
  invalid: "Domínio inválido. Escreva só o nome, como exemplo.com.br.",
};

const deadlineFrom = (now: Date) =>
  new Date(now.getTime() + config.domainOwnership.pendingTokenTtlMs);

function toSummary(domain: DomainRecord, state: DomainState): DomainSummary {
  return {
    id: domain.id,
    hostname: domain.hostname,
    status: state.status,
    statusReason: state.statusReason,
    ownershipVerified: state.ownershipVerifiedAt !== null,
  };
}

function toDetail(domain: DomainRecord, now: Date): DomainDetail {
  const state = currentState(domain, now);
  const awaitingProof =
    state.status === "PENDING" && !state.ownershipVerifiedAt;

  return {
    ...toSummary(domain, state),
    tokenExpiresAt: awaitingProof ? state.tokenExpiresAt : null,
    record:
      state.status === "REJECTED"
        ? null
        : {
            name: recordName(domain.hostname),
            value: recordValue(domain.token),
          },
  };
}

/** Inexistente, removido, de outra conta ou com `id` malformado: o mesmo 404. */
async function findOwned(
  userId: string,
  id: string,
  { repository }: DomainDeps,
) {
  const found = z.uuid().safeParse(id).success
    ? await repository.findById(id)
    : undefined;
  return ensureOwned(found, userId);
}

/** `userId` vem sempre da sessão, nunca do que o navegador enviou. */
export async function addDomain(
  userId: string,
  input: string,
  { repository, clock }: DomainDeps,
): Promise<DomainDetail> {
  const parsed = parseHostname(input);
  if (!parsed.ok)
    throw new AppError("INVALID_HOSTNAME", REFUSALS[parsed.reason]);

  const now = clock.now();
  const created = await repository.insert({
    userId,
    hostname: parsed.hostname,
    registrableDomain: parsed.registrableDomain,
    token: generateToken(),
    ...registerDomain(deadlineFrom(now)),
  });
  if (!created) {
    throw new AppError(
      "DOMAIN_ALREADY_REGISTERED",
      "Você já cadastrou este domínio. Abra-o na lista.",
      409,
    );
  }
  return toDetail(created, now);
}

export async function listDomains(
  userId: string,
  { repository, clock }: DomainDeps,
): Promise<DomainSummary[]> {
  const now = clock.now();
  const found = await repository.listByUser(userId);
  return found.map((domain) => toSummary(domain, currentState(domain, now)));
}

export async function getDomain(
  userId: string,
  id: string,
  deps: DomainDeps,
): Promise<DomainDetail> {
  const domain = await findOwned(userId, id, deps);
  return toDetail(domain, deps.clock.now());
}

/** Troca o token vencido por um novo, com outro prazo. */
export async function renewDomainToken(
  userId: string,
  id: string,
  deps: DomainDeps,
): Promise<DomainDetail> {
  const domain = await findOwned(userId, id, deps);
  const now = deps.clock.now();
  const renewed = transitionDomain(currentState(domain, now), {
    type: "TOKEN_RENEWED",
    tokenExpiresAt: deadlineFrom(now),
  });
  if (!renewed) {
    throw new AppError(
      "TOKEN_NOT_RENEWABLE",
      domain.statusReason === "REPUTATION"
        ? "Este domínio foi reprovado na análise e não recebe um token novo."
        : "Um token novo só é gerado quando o anterior vence sem o registro ser encontrado.",
      409,
    );
  }

  const saved = await deps.repository.renewToken(domain, {
    ...renewed.state,
    token: generateToken(),
  });
  if (!saved) {
    throw new AppError(
      "DOMAIN_CHANGED",
      "O domínio mudou enquanto isso. Recarregue a página.",
      409,
    );
  }
  return toDetail(saved, now);
}
