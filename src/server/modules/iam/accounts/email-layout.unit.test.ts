import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderEmail } from "./email-layout";

const options = { appUrl: "https://qrypt.exemplo.com.br" };

describe("layout dos e-mails", () => {
  it("põe o nome do sistema, o título e a descrição nesta ordem", () => {
    const { html, text } = renderEmail(
      {
        title: "Um título",
        description: ["Antes.", { code: "042917" }, "Depois."],
      },
      options,
    );
    const body = html.slice(html.indexOf("<body"));
    const positions = [
      ">QRypt<",
      ">Um título<",
      ">Antes.<",
      ">042917<",
      ">Depois.<",
    ].map((part) => body.indexOf(part));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(text).toBe("QRypt\n\nUm título\n\nAntes.\n\n042917\n\nDepois.");
  });

  it("dá ao código uma linha própria, maior que o texto comum", () => {
    const { html } = renderEmail(
      { title: "Título", description: ["Texto.", { code: "042917" }] },
      options,
    );
    const size = (content: string) => {
      const style = html.match(
        new RegExp(`<p style="([^"]*)">${content}</p>`),
      )?.[1];
      return Number(style?.match(/font-size:(\d+)px/)?.[1]);
    };

    expect(size("042917")).toBeGreaterThanOrEqual(2 * size("Texto\\."));
  });

  it("trata título, descrição e código como texto", () => {
    const { html } = renderEmail(
      {
        title: "<b>",
        description: ['<a href="https://golpe.example">', { code: "<i>" }],
      },
      options,
    );

    expect(html).not.toMatch(/<(a|b|i)[ >]/);
    expect(html).toContain("&lt;a href=&quot;https://golpe.example&quot;&gt;");
  });

  it("aponta só para fontes que o site publica", () => {
    const { html } = renderEmail({ title: "t", description: [] }, options);
    const files = [...html.matchAll(/url\('([^']+)'\)/g)].map(
      ([, url]) => new URL(url).pathname,
    );

    expect(files).toHaveLength(2);
    for (const file of files) {
      expect(existsSync(path.join("public", file))).toBe(true);
    }
  });
});
