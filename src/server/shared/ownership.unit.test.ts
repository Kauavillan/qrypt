import { describe, expect, it } from "vitest";
import { ensureOwned } from "./ownership";

const resource = { userId: "ana", name: "exemplo" };
const notFound = expect.objectContaining({ code: "NOT_FOUND", status: 404 });

describe("propriedade do recurso", () => {
  it("devolve o recurso ao dono", () => {
    expect(ensureOwned(resource, "ana")).toBe(resource);
  });

  it("trata o recurso de outra conta como inexistente", () => {
    expect(() => ensureOwned(resource, "bia")).toThrow(notFound);
    expect(() => ensureOwned(undefined, "ana")).toThrow(notFound);
  });
});
