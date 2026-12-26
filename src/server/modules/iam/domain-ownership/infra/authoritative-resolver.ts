import "server-only";
import { Resolver } from "node:dns/promises";
import type { DnsProbe, DnsResolver } from "../application/ports";

const OPTIONS = { timeout: 3000, tries: 2 };

function errorCode(error: unknown): string {
  if (error instanceof Error && "code" in error) return String(error.code);
  return error instanceof Error ? error.message : String(error);
}

const isAbsent = (code: string) => code === "ENOTFOUND" || code === "ENODATA";

/** Sobe pelos rótulos até achar a zona que tem servidores de nomes. */
async function findZone(name: string) {
  const system = new Resolver(OPTIONS);
  const labels = name.split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const zone = labels.slice(i).join(".");
    try {
      return { zone, nameservers: await system.resolveNs(zone) };
    } catch (error) {
      if (!isAbsent(errorCode(error))) throw error;
    }
  }
  throw new Error("zona não encontrada");
}

export const authoritativeResolver: DnsResolver = {
  label: "Servidores autoritativos (UDP 53)",
  async resolveTxt(name): Promise<DnsProbe> {
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);
    const raw: Record<string, unknown> = {};
    try {
      const { zone, nameservers } = await findZone(name);
      const system = new Resolver(OPTIONS);
      const addresses = (
        await Promise.all(
          nameservers.map((ns) => system.resolve4(ns).catch(() => [])),
        )
      ).flat();
      Object.assign(raw, { zone, nameservers, addresses });
      if (!addresses.length)
        throw new Error("nenhum IP para os servidores de nomes");

      const direct = new Resolver(OPTIONS);
      direct.setServers(addresses);
      const chunks = await direct.resolveTxt(name);
      raw.txt = chunks;
      // A consulta direta não valida DNSSEC.
      const records = chunks.map((parts) => parts.join(""));
      return {
        result: { kind: "found", records, dnssecValidated: false },
        raw,
        durationMs: elapsed(),
      };
    } catch (error) {
      const code = errorCode(error);
      raw.errorCode = code;
      return {
        result: isAbsent(code)
          ? { kind: "not_found" }
          : { kind: "error", reason: code },
        raw,
        durationMs: elapsed(),
      };
    }
  },
};
