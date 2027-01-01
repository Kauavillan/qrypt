import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProfileForm } from "./profile-form";

const render = (displayName: string) =>
  renderToStaticMarkup(
    <ProfileForm
      displayName={displayName}
      email="ana@exemplo.com.br"
      nameMaxLength={120}
    />,
  );

describe("ProfileForm", () => {
  it("mostra o nome como texto, sem interpretar HTML", () => {
    const markup = render('<img src=x onerror="alert(1)">');

    expect(markup).not.toContain("<img");
    expect(markup).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("apresenta o nome como informado pelo emissor, nunca como verificado", () => {
    const markup = render("Ana Souza");

    expect(markup).toMatch(/Nome informado pelo emissor<\/\w+><\w+[^>]*>Ana Souza</);
    expect(markup).not.toMatch(/verificad/i);
  });

  it("diz o limite do nome, sem cortar o que for colado", () => {
    const markup = render("Ana Souza");

    expect(markup).toContain("Até 120 caracteres.");
    expect(markup).not.toMatch(/maxlength/i);
  });

  it("mostra o e-mail só para consulta", () => {
    const markup = render("Ana Souza");

    expect(markup).toContain("ana@exemplo.com.br");
    expect(markup.match(/<input/g)).toHaveLength(1);
  });
});
