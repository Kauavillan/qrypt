import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { Field } from "./field";

const render = (node: React.ReactNode) => {
  const host = renderToStaticMarkup(node);
  const attribute = (tag: string, name: string) =>
    new RegExp(`<${tag}\\b[^>]*?\\s${name}="([^"]*)"`).exec(host)?.[1];
  return { host, attribute };
};

describe("Field", () => {
  it("liga o rótulo ao campo", () => {
    const { attribute } = render(<Field label="Hostname" />);

    expect(attribute("input", "id")).toBeTruthy();
    expect(attribute("label", "for")).toBe(attribute("input", "id"));
    expect(attribute("input", "aria-invalid")).toBeUndefined();
    expect(attribute("input", "aria-describedby")).toBeUndefined();
  });

  it("descreve o campo pela dica e pelo erro", () => {
    const { host, attribute } = render(
      <Field
        id="url"
        label="Endereço"
        hint="Use https."
        error="Endereço inválido."
      />,
    );

    expect(attribute("input", "aria-invalid")).toBe("true");
    expect(attribute("input", "aria-describedby")).toBe("url-hint url-error");
    expect(host).toContain('id="url-hint"');
    expect(host).toContain('id="url-error"');
  });

  it("preserva a descrição e a invalidez informadas por quem usa", () => {
    const { attribute } = render(
      <Field
        id="url"
        label="Endereço"
        hint="Use https."
        aria-describedby="ajuda"
        aria-invalid
      />,
    );

    expect(attribute("input", "aria-describedby")).toBe("ajuda url-hint");
    expect(attribute("input", "aria-invalid")).toBe("true");
  });

  it("esconde a senha até o botão ser acionado", () => {
    const { host, attribute } = render(
      <Field id="senha" label="Senha" type="password" />,
    );

    expect(attribute("input", "type")).toBe("password");
    expect(attribute("button", "type")).toBe("button");
    expect(attribute("button", "aria-label")).toBe("Mostrar senha");
    expect(attribute("button", "aria-controls")).toBe("senha");
    expect(host).toContain('data-icon="eye-open"');
  });

  it("só põe o botão no campo de senha", () => {
    expect(render(<Field label="E-mail" type="email" />).host).not.toContain(
      "<button",
    );
  });

  it("mostra o erro com cor, ícone e texto", () => {
    const { host } = render(<Field label="Token" error="Token inválido." />);

    expect(host).toContain("text-blocked");
    expect(host).toContain('data-icon="cross"');
    expect(host).toContain("Token inválido.");
  });
});

describe("Button", () => {
  it("durante o envio continua focável", () => {
    const { host, attribute } = render(<Button pending>Ok</Button>);

    expect(attribute("button", "aria-disabled")).toBe("true");
    expect(host).not.toMatch(/\sdisabled=/);
  });

  it("só envia o formulário quando pedido", () => {
    expect(render(<Button>Ok</Button>).attribute("button", "type")).toBe(
      "button",
    );
    expect(
      render(<Button type="submit">Ok</Button>).attribute("button", "type"),
    ).toBe("submit");
  });
});
