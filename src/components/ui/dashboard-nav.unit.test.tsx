import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardNavLinks } from "./dashboard-nav";

const current = (pathname: string | null) =>
  [
    ...renderToStaticMarkup(
      <DashboardNavLinks pathname={pathname} />,
    ).matchAll(/aria-current="(\w+)"[^>]*>([^<]+)</g),
  ].map(([, value, label]) => [label, value]);

describe("DashboardNavLinks", () => {
  it("marca o link da página atual", () => {
    expect(current("/dominios")).toEqual([["Domínios", "page"]]);
  });

  it("marca a seção numa página interna", () => {
    expect(current("/dominios/abc")).toEqual([["Domínios", "true"]]);
  });

  it.each([null, "/", "/dominios-antigos"])("não marca nada em %s", (path) => {
    expect(current(path)).toEqual([]);
  });
});
