import { decodeJwt, SignJWT, UnsecuredJWT } from "jose";
import { describe, expect, it } from "vitest";
import { config } from "@/server/shared/config";
import { testEnv } from "../../../../../tests/test-env";
import { createSessionToken, readSessionToken } from "./session-token";

const SESSION = {
  userId: "3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11",
  sessionVersion: 3,
};
const START = Date.parse("2030-01-01T12:00:00Z");
const { ttlMs } = config.session;

const at = (instant: number) => ({ clock: { now: () => new Date(instant) } });
const issue = () => createSessionToken(SESSION, at(START));
const read = (token: string, instant = START) =>
  readSessionToken(token, at(instant));

const key = new TextEncoder().encode(testEnv.JWT_SECRET);
const seconds = START / 1000;
const CLAIMS = {
  sub: SESSION.userId,
  sv: SESSION.sessionVersion,
  iat: seconds,
  exp: seconds + ttlMs / 1000,
};
const sign = (claims: Record<string, unknown>, alg = "HS256") =>
  new SignJWT(claims).setProtectedHeader({ alg }).sign(key);

describe("token de sessão", () => {
  it("devolve a conta e a versão de quem entrou", async () => {
    expect(await read(await issue())).toEqual(SESSION);
  });

  it("leva só a conta, a versão e os horários", async () => {
    expect(decodeJwt(await issue())).toEqual(CLAIMS);
  });

  it("vale por 8 horas e nem um segundo a mais", async () => {
    const token = await issue();

    expect(ttlMs).toBe(8 * 60 * 60 * 1000);
    expect(await read(token, START + ttlMs - 1000)).toEqual(SESSION);
    expect(await read(token, START + ttlMs)).toBeUndefined();
  });

  it("recusa conteúdo ou assinatura alterados", async () => {
    const [header, payload, signature] = (await issue()).split(".");
    const other = Buffer.from(
      JSON.stringify({ ...CLAIMS, sv: 4 }),
    ).toString("base64url");
    const flipped = (signature.startsWith("A") ? "B" : "A") + signature.slice(1);

    expect(await read(`${header}.${other}.${signature}`)).toBeUndefined();
    expect(await read(`${header}.${payload}.${flipped}`)).toBeUndefined();
  });

  it("recusa o token assinado com outro segredo", async () => {
    const token = await createSessionToken(SESSION, {
      ...at(START),
      secret: "another-secret-00000000000000000",
    });

    expect(await read(token)).toBeUndefined();
  });

  it("só aceita o algoritmo com que assina", async () => {
    const unsigned = new UnsecuredJWT(CLAIMS).encode();
    // Mesmo segredo e mesmo conteúdo: só o algoritmo muda.
    const stronger = await sign(CLAIMS, "HS512");

    expect(await read(unsigned)).toBeUndefined();
    expect(await read(stronger)).toBeUndefined();
  });

  it.each(["sub", "sv", "iat", "exp"] as const)(
    "recusa o token sem %s",
    async (claim) => {
      const claims: Record<string, unknown> = { ...CLAIMS };
      delete claims[claim];

      expect(await read(await sign(claims))).toBeUndefined();
    },
  );

  it.each<[string, Record<string, unknown>]>([
    ["uma conta que não é um identificador", { sub: "ana" }],
    ["uma versão que não é um número", { sv: "3" }],
  ])("recusa %s", async (_, change) => {
    expect(await read(await sign({ ...CLAIMS, ...change }))).toBeUndefined();
  });

  it.each(["", "abc", "a.b.c"])("recusa o texto %j", async (token) => {
    expect(await read(token)).toBeUndefined();
  });
});
