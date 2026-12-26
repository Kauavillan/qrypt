import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BUTTON_VARIANTS } from "./button";
import { tones } from "./tones";

const source = fileURLToPath(new URL("../..", import.meta.url));
const css = readFileSync(path.join(source, "app/globals.css"), "utf8");
const tokens = new Map(
  [...css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6});/g)].map(
    ([, name, hex]) => [name, hex],
  ),
);

/** Luminância relativa definida pela WCAG. */
function luminance(token: string): number {
  const hex = tokens.get(token);
  if (!hex) throw new Error(`Token de cor desconhecido: ${token}`);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

/** Par de texto e fundo declarado numa lista de classes. */
function pair(classes: string): [string, string] {
  const find = (prefix: string) => {
    const match = classes
      .split(" ")
      .find((name) => name.startsWith(prefix) && tokens.has(name.slice(prefix.length)));
    if (!match) throw new Error(`Falta ${prefix}* em "${classes}".`);
    return match.slice(prefix.length);
  };
  return [find("text-"), find("bg-")];
}

const textPairs: [string, string][] = [
  ...Object.values(tones).map(pair),
  ...Object.values(BUTTON_VARIANTS).map(pair),
  // Texto, texto secundário e mensagem de erro sobre os fundos das telas.
  ["brand", "white"],
  ["brand", "surface"],
  ["muted", "white"],
  ["muted", "surface"],
  ["blocked", "white"],
  ["blocked", "surface"],
];

describe("cores", () => {
  it.each(textPairs)("texto %s sobre %s tem pelo menos 4,5:1", (text, bg) => {
    expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // Bordas de controles e o contorno de foco não são texto: o mínimo é 3:1.
  it.each([
    ["control", "white"],
    ["control", "surface"],
    ["brand", "surface"],
  ])("contorno %s sobre %s tem pelo menos 3:1", (line, bg) => {
    expect(contrast(line, bg)).toBeGreaterThanOrEqual(3);
  });

  it("remove a paleta padrão do Tailwind", () => {
    expect(css).toContain("--color-*: initial;");
  });

  it("só usa o verde nos arquivos autorizados", () => {
    const users = readdirSync(source, { recursive: true, encoding: "utf8" })
      .map((file) => file.split(path.sep).join("/"))
      .filter((file) => /\.(tsx?|css)$/.test(file) && !/\.test\./.test(file))
      .filter((file) =>
        /-verified\b|tones\.verified|["']verified["']/.test(
          readFileSync(path.join(source, file), "utf8"),
        ),
      );

    expect(users.sort()).toEqual([
      "app/globals.css",
      "components/ui/status-badge.tsx",
      "components/ui/tones.ts",
      // Verde apenas quando a posse é comprovada.
      "features/domain-proof/proof-result.tsx",
    ]);
  });
});
