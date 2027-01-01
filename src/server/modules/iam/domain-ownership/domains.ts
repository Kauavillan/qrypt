import "server-only";
import { systemClock } from "@/server/shared/clock";
import * as useCases from "./application/domains";
import { domainRepository } from "./infra/domain-repository";

// Os casos de uso, já ligados ao banco e ao relógio do sistema.
const deps = { repository: domainRepository, clock: systemClock };

export const addDomain = (userId: string, hostname: string) =>
  useCases.addDomain(userId, hostname, deps);

export const listDomains = (userId: string) =>
  useCases.listDomains(userId, deps);

export const getDomain = (userId: string, id: string) =>
  useCases.getDomain(userId, id, deps);

export const renewDomainToken = (userId: string, id: string) =>
  useCases.renewDomainToken(userId, id, deps);
