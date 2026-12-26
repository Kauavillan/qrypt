import "server-only";
import { z } from "zod";
import { config } from "@/server/shared/config";
import type { DnsResolver, DnsTxtResult } from "../application/ports";

const TXT = 16;
const NOERROR = 0;
const NXDOMAIN = 3;

const responseSchema = z.object({
  Status: z.number(),
  AD: z.boolean(),
  Answer: z.array(z.object({ type: z.number(), data: z.string() })).optional(),
});

/** Une as partes de um TXT: `"abc" "def"` vira `abcdef`. */
function joinTxt(data: string): string {
  if (!data.startsWith('"')) return data;
  const parts = data.match(/"(?:[^"\\]|\\.)*"/g) ?? [];
  return parts.map((p) => p.slice(1, -1).replace(/\\(.)/g, "$1")).join("");
}

function interpret(body: unknown): DnsTxtResult {
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success)
    return { kind: "error", reason: "resposta em formato inesperado" };

  const { Status, AD, Answer = [] } = parsed.data;
  if (Status === NXDOMAIN) return { kind: "not_found" };
  if (Status !== NOERROR)
    return { kind: "error", reason: `código DNS ${Status}` };

  const records = Answer.filter((a) => a.type === TXT).map((a) =>
    joinTxt(a.data),
  );
  return records.length
    ? { kind: "found", records, dnssecValidated: AD }
    : { kind: "not_found" };
}

function dohResolver(label: string, endpoint: string): DnsResolver {
  return {
    label,
    async resolveTxt(name) {
      const url = `${endpoint}?name=${encodeURIComponent(name)}&type=TXT`;
      const startedAt = performance.now();
      const elapsed = () => Math.round(performance.now() - startedAt);
      try {
        const response = await fetch(url, {
          headers: { accept: "application/dns-json" },
          cache: "no-store",
          signal: AbortSignal.timeout(config.domainOwnership.dohTimeoutMs),
        });
        const text = await response.text();
        const raw = { url, httpStatus: response.status, body: text as unknown };
        if (!response.ok) {
          const reason = `HTTP ${response.status}`;
          return {
            result: { kind: "error", reason },
            raw,
            durationMs: elapsed(),
          };
        }
        raw.body = JSON.parse(text);
        return { result: interpret(raw.body), raw, durationMs: elapsed() };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return {
          result: { kind: "error", reason },
          raw: { url },
          durationMs: elapsed(),
        };
      }
    },
  };
}

export const dohResolvers: DnsResolver[] = [
  dohResolver("Cloudflare (DoH)", "https://cloudflare-dns.com/dns-query"),
  dohResolver("Google (DoH)", "https://dns.google/resolve"),
];
