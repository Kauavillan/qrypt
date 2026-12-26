import "server-only";
import { randomBytes } from "node:crypto";
import { TOKEN_BYTES } from "../domain/ownership";

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}
