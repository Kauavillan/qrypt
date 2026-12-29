import { describe, expect, it } from "vitest";
import { config } from "@/server/shared/config";
import { hashPassword, UNUSABLE_HASH, verifyPassword } from "./password";

const PASSWORD = "uma senha bem comprida";

describe("hash da senha", () => {
  it("guarda o algoritmo, os parâmetros, o sal e o hash, nunca a senha", async () => {
    const stored = await hashPassword(PASSWORD);

    const { cost, blockSize, parallelization } = config.password.scrypt;
    expect(stored.split("$")).toEqual([
      "scrypt",
      String(cost),
      String(blockSize),
      String(parallelization),
      expect.stringMatching(/^[\w-]{22}$/),
      expect.stringMatching(/^[\w-]{43}$/),
    ]);
    expect(stored).not.toContain(PASSWORD);
  });

  it("usa um sal diferente a cada vez", async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(await hashPassword(PASSWORD));
  });

  it("aceita só a senha que gerou o hash", async () => {
    const stored = await hashPassword(PASSWORD);

    expect(await verifyPassword(PASSWORD, stored)).toBe(true);
    expect(await verifyPassword(`${PASSWORD} `, stored)).toBe(false);
    expect(await verifyPassword(PASSWORD.toUpperCase(), stored)).toBe(false);
  });

  it("aceita a mesma senha com os acentos compostos de outra forma", async () => {
    const stored = await hashPassword("maçã-verde".normalize("NFC"));

    expect(await verifyPassword("maçã-verde".normalize("NFD"), stored)).toBe(
      true,
    );
  });

  it.each([
    "",
    "senha",
    "bcrypt$1$2$3$c2Fs$aGFzaA",
    "scrypt$32768$8$3$c2Fs$",
    UNUSABLE_HASH,
  ])('recusa "%s"', async (stored) => {
    expect(await verifyPassword(PASSWORD, stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });
});
