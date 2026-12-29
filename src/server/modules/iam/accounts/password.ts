import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { config } from "@/server/shared/config";

const ALGORITHM = "scrypt";
const SALT_BYTES = 16;
const KEY_BYTES = 32;

type Params = typeof config.password.scrypt;

function derive(
  password: string,
  salt: Buffer,
  { cost, blockSize, parallelization }: Params | Record<keyof Params, number>,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      // Aparelhos diferentes podem compor os acentos de formas diferentes.
      password.normalize("NFKC"),
      salt,
      KEY_BYTES,
      {
        N: cost,
        r: blockSize,
        p: parallelization,
        maxmem: 256 * cost * blockSize,
      },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

function encode(params: Params, salt: Buffer, key: Buffer): string {
  const { cost, blockSize, parallelization } = params;
  return [
    ALGORITHM,
    cost,
    blockSize,
    parallelization,
    salt.toString("base64url"),
    key.toString("base64url"),
  ].join("$");
}

/**
 * Hash que nenhuma senha satisfaz, com o custo de um verdadeiro: conferi-lo
 * leva o mesmo tempo que conferir a senha de uma conta.
 */
export const UNUSABLE_HASH = encode(
  config.password.scrypt,
  Buffer.alloc(SALT_BYTES),
  Buffer.alloc(KEY_BYTES),
);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const params = config.password.scrypt;
  return encode(params, salt, await derive(password, salt, params));
}

/** Os parâmetros saem do próprio hash, para poderem mudar com o tempo. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const [algorithm, cost, blockSize, parallelization, salt, key] =
    stored.split("$");
  const expected = Buffer.from(key ?? "", "base64url");
  if (algorithm !== ALGORITHM || expected.length !== KEY_BYTES) return false;

  const actual = await derive(password, Buffer.from(salt, "base64url"), {
    cost: Number(cost),
    blockSize: Number(blockSize),
    parallelization: Number(parallelization),
  });
  return timingSafeEqual(actual, expected);
}
