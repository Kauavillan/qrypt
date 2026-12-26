import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testEnv } from "../tests/test-env";
import { proxy } from "./proxy";

afterEach(() => {
  vi.restoreAllMocks();
});

const request = (method: string, origin: string) =>
  new NextRequest(`${testEnv.APP_URL}/api/x`, {
    method,
    headers: { origin },
  });

describe("proxy", () => {
  it("deixa seguir a alteração do próprio sistema e qualquer leitura", () => {
    expect(proxy(request("POST", testEnv.APP_URL)).status).toBe(200);
    expect(proxy(request("GET", "https://golpe.example")).status).toBe(200);
  });

  it("recusa a alteração de outro site e registra só o host", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = proxy(request("DELETE", "https://golpe.example/x"));

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      error: { code: "INVALID_ORIGIN" },
    });
    expect(JSON.parse(log.mock.calls[0][0] as string)).toMatchObject({
      event: "origin_rejected",
      method: "DELETE",
      originHost: "golpe.example",
    });
  });
});
