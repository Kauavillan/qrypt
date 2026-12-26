import "server-only";
import { recordName, recordValue } from "../domain/ownership";
import type { DnsProbe, DnsResolver } from "./ports";

export interface MethodReport extends DnsProbe {
  label: string;
  tokenFound: boolean;
}

export interface OwnershipReport {
  checkedAt: string;
  recordName: string;
  expectedValue: string;
  dohProven: boolean;
  authoritativeFound: boolean;
  doh: MethodReport[];
  authoritative: MethodReport;
}

export async function checkOwnership(
  input: { hostname: string; token: string },
  deps: { doh: DnsResolver[]; authoritative: DnsResolver },
): Promise<OwnershipReport> {
  const name = recordName(input.hostname);
  const expectedValue = recordValue(input.token);

  const probe = async (resolver: DnsResolver): Promise<MethodReport> => {
    const { result, raw, durationMs } = await resolver.resolveTxt(name);
    const tokenFound =
      result.kind === "found" && result.records.includes(expectedValue);
    return { label: resolver.label, result, raw, durationMs, tokenFound };
  };

  const [authoritative, ...doh] = await Promise.all(
    [deps.authoritative, ...deps.doh].map(probe),
  );

  return {
    checkedAt: new Date().toISOString(),
    recordName: name,
    expectedValue,
    dohProven: doh.length > 0 && doh.every((report) => report.tokenFound),
    authoritativeFound: authoritative.tokenFound,
    doh,
    authoritative,
  };
}
