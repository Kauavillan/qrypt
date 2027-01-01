import { describe, expect, it } from "vitest";
import { parseHostname, type HostnameRefusal } from "./hostname";

describe("hostname digitado pelo emissor", () => {
  it.each<[string, string, string]>([
    ["exemplo.com.br", "exemplo.com.br", "exemplo.com.br"],
    ["  Loja.Exemplo.COM.BR.  ", "loja.exemplo.com.br", "exemplo.com.br"],
    ["www.exemplo.com.br", "www.exemplo.com.br", "exemplo.com.br"],
    ["MÜNCHEN.de", "xn--mnchen-3ya.de", "xn--mnchen-3ya.de"],
    ["exemplo。com。", "exemplo.com", "exemplo.com"],
    ["a.b.github.io", "a.b.github.io", "b.github.io"],
    ["loja.vercel.app", "loja.vercel.app", "loja.vercel.app"],
    ["exemplo.com.br.golpe.com", "exemplo.com.br.golpe.com", "golpe.com"],
  ])("normaliza %s", (input, hostname, registrableDomain) => {
    expect(parseHostname(input)).toEqual({
      ok: true,
      hostname,
      registrableDomain,
    });
  });

  it.each<[HostnameRefusal, string[]]>([
    [
      "ip",
      [
        "192.168.0.1",
        "8.8.8.8.",
        "2130706433",
        "0x7f.1",
        "１２７.０.０.１",
        "::1",
        "[::1]",
        "2001:db8::1",
        "::ffff:127.0.0.1",
      ],
    ],
    ["localhost", ["localhost", "LOCALHOST.", "api.localhost"]],
    [
      "public-suffix",
      ["com", "br", "com.br", "co.uk", "github.io", "vercel.app", "GitHub.IO."],
    ],
    [
      "invalid",
      [
        "",
        "   ",
        ".",
        "intranet",
        "servidor.local",
        "api.internal",
        "exemplo..com",
        "exemplo.com..",
        "-exemplo.com",
        "exemplo-.com",
        "ex_emplo.com",
        "*.exemplo.com",
        "exem plo.com",
        "https://exemplo.com",
        "exemplo.com/caminho",
        "exemplo.com\\caminho",
        "exemplo.com?a=1",
        "exemplo.com#a",
        "exemplo.com:443",
        "exemplo.com.br@golpe.com",
        "exemplo%2ecom",
        "exemplo.com／golpe",
        "exemplo.com\u0000",
        "\u001fexemplo.com",
        `${"a".repeat(64)}.com`,
        `${`${"a".repeat(63)}.`.repeat(4)}com`,
      ],
    ],
  ])("recusa como %s", (reason, inputs) => {
    for (const input of inputs) {
      expect(parseHostname(input), input).toEqual({ ok: false, reason });
    }
  });
});
