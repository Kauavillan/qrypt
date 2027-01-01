import "server-only";
import { checkOwnership } from "./domain-ownership/application/check-ownership";
import { authoritativeResolver } from "./domain-ownership/infra/authoritative-resolver";
import { dohResolvers } from "./domain-ownership/infra/doh-resolver";
import { saveProof } from "./domain-ownership/infra/proof-repository";

export { createAccount, signIn } from "./accounts/account.service";
export { emailSchema } from "./accounts/email";
export {
  displayNameSchema,
  newPasswordSchema,
  passwordSchema,
} from "./accounts/fields";
export { requestOtp } from "./accounts/otp.service";
export {
  getProfile,
  updateProfile,
  type Profile,
} from "./accounts/profile.service";
export { generateToken } from "./domain-ownership/application/generate-token";
export type {
  DomainDetail,
  DomainSummary,
} from "./domain-ownership/application/domains";
export {
  addDomain,
  getDomain,
  listDomains,
  renewDomainToken,
} from "./domain-ownership/domains";
export { requireApiSession, requireSession } from "./session/guards";
export {
  clearSessionCookie,
  setSessionCookie,
} from "./session/session-cookie";
export type { AuthenticatedUser } from "./session/session.service";
export { parseHostname } from "./domain-ownership/domain/hostname";
export {
  recordName,
  recordValue,
} from "./domain-ownership/domain/ownership";
export { listProofs } from "./domain-ownership/infra/proof-repository";

export async function runOwnershipProof(hostname: string, token: string) {
  const report = await checkOwnership(
    { hostname, token },
    { doh: dohResolvers, authoritative: authoritativeResolver },
  );
  const database = await saveProof({
    hostname,
    token,
    dohProven: report.dohProven,
    authoritativeFound: report.authoritativeFound,
    report,
  });
  return { report, database };
}
