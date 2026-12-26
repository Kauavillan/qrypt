import { describe, expect, it } from "vitest";
import { testEnv } from "../../../tests/test-env";
import { assertTrustedOrigin, trustedOrigins } from "./origin";

const request = (method: string, origin?: string) => ({
  method,
  headers: new Headers(origin === undefined ? {} : { origin }),
});

describe("origem da requisição", () => {
  it.each(["GET", "HEAD", "OPTIONS"])("não exige origem em %s", (method) => {
    expect(() => assertTrustedOrigin(request(method))).not.toThrow();
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])(
    "aceita %s vindo do próprio sistema",
    (method) => {
      expect(() =>
        assertTrustedOrigin(request(method, testEnv.APP_URL)),
      ).not.toThrow();
    },
  );

  it.each([
    undefined,
    "",
    "null",
    "https://golpe.example",
    `${testEnv.APP_URL}.golpe.example`,
    `${testEnv.APP_URL}/`,
    "https://localhost:3100",
    "http://localhost:3101",
  ])("recusa alteração com a origem %s", (origin) => {
    expect(() => assertTrustedOrigin(request("POST", origin))).toThrow(
      expect.objectContaining({ code: "INVALID_ORIGIN", status: 403 }),
    );
  });

  const platform = {
    VERCEL_URL: "qrypt-abc.vercel.app",
    VERCEL_BRANCH_URL: "qrypt-git-feat.vercel.app",
  };

  it("aceita os endereços da prévia só numa prévia", () => {
    const app = "https://qrypt.example";

    expect(
      trustedOrigins(app, { ...platform, VERCEL_ENV: "preview" }),
    ).toEqual([
      app,
      "https://qrypt-abc.vercel.app",
      "https://qrypt-git-feat.vercel.app",
    ]);
    expect(
      trustedOrigins(app, { ...platform, VERCEL_ENV: "production" }),
    ).toEqual([app]);
    expect(trustedOrigins(app, { VERCEL_ENV: "preview" })).toEqual([app]);
  });
});
