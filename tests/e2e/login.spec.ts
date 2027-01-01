import { expect, test, type Page } from "@playwright/test";
import { expectComfortableControls } from "./auth-helpers";

const EMAIL = "ana@exemplo.com.br";
const PASSWORD = "uma senha bem comprida";
const INCORRECT = "E-mail ou senha incorretos.";

/**
 * Responde à rota de entrada no próprio navegador: o ambiente de teste não tem
 * banco. Devolve os corpos recebidos.
 */
async function stubApi(page: Page) {
  const received: unknown[] = [];
  await page.route("**/api/auth/session", async (route) => {
    const body = route.request().postDataJSON() as { password: string };
    received.push(body);
    if (body.password === PASSWORD) return route.fulfill({ status: 204 });
    await route.fulfill({
      status: 401,
      json: { error: { code: "INVALID_CREDENTIALS", message: INCORRECT } },
    });
  });
  return received;
}

const emailField = (page: Page) => page.getByLabel("E-mail");
const passwordField = (page: Page) =>
  page.getByLabel("Senha", { exact: true });
const enter = (page: Page) => page.getByRole("button", { name: "Entrar" });
// O botão só responde depois de a página hidratar.
const open = (page: Page) =>
  page.goto("/login", { waitUntil: "networkidle" });

test("entra com o e-mail e a senha", async ({ page }) => {
  const received = await stubApi(page);
  // Sem banco no teste, o painel é substituído por uma página qualquer.
  await page.route("**/dominios", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Painel</h1>" }),
  );
  await open(page);

  await emailField(page).fill("  Ana@Exemplo.com.br ");
  await passwordField(page).fill("senha errada");
  await enter(page).click();

  await expect(page.getByText(INCORRECT)).toBeVisible();
  await expect(passwordField(page)).toHaveValue("");
  await expect(passwordField(page)).toBeFocused();

  await passwordField(page).fill(PASSWORD);
  await passwordField(page).press("Enter");

  await expect(page).toHaveURL(/\/dominios$/);
  expect(received.at(-1)).toEqual({ email: EMAIL, password: PASSWORD });
});

test("não envia sem o e-mail e a senha", async ({ page }) => {
  const received = await stubApi(page);
  await open(page);

  await enter(page).click();

  await expect(page.getByText("Informe seu e-mail.")).toBeVisible();
  await expect(page.getByText("Informe sua senha.")).toBeVisible();
  await expect(emailField(page)).toBeFocused();
  expect(received).toEqual([]);
});

test("uma falha que não é da senha mantém o que foi digitado", async ({
  page,
}) => {
  await page.route("**/api/auth/session", (route) => route.abort());
  await open(page);

  await emailField(page).fill(EMAIL);
  await passwordField(page).fill(PASSWORD);
  await enter(page).click();

  await expect(page.getByText("Não foi possível concluir.")).toBeVisible();
  await expect(passwordField(page)).toHaveValue(PASSWORD);
});

test("leva ao cadastro", async ({ page }) => {
  await open(page);

  await page.getByRole("link", { name: "Criar conta" }).click();

  await expect(page).toHaveURL(/\/cadastro$/);
  await expect(
    page.getByRole("heading", { name: "Criar conta" }),
  ).toBeVisible();
});

test("mostra e volta a esconder a senha", async ({ page }) => {
  await open(page);
  await passwordField(page).fill(PASSWORD);
  await expect(passwordField(page)).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(passwordField(page)).toHaveAttribute("type", "text");
  await expect(passwordField(page)).toHaveValue(PASSWORD);

  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(passwordField(page)).toHaveAttribute("type", "password");
});

test("não guarda a senha ao sair da tela", async ({ page }) => {
  await open(page);
  await passwordField(page).fill(PASSWORD);
  await page.getByRole("button", { name: "Mostrar senha" }).click();

  await page.getByRole("link", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/cadastro$/);
  await page.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/login$/);

  const field = passwordField(page).filter({ visible: true });
  await expect(field).toHaveValue("");
  await expect(field).toHaveAttribute("type", "password");
});

test("os controles do login têm 44 px e nada passa da largura", async ({
  page,
}) => {
  await open(page);

  await expectComfortableControls(page);
});

test("a API recusa o pedido sem origem", async ({ request }) => {
  for (const path of ["otp", "account", "session"]) {
    const response = await request.post(`/api/auth/${path}`, {
      data: { email: EMAIL },
    });

    expect(response.status()).toBe(403);
  }
});

test("a API recusa dados inválidos", async ({ request, baseURL }) => {
  for (const path of ["otp", "account", "session"]) {
    const response = await request.post(`/api/auth/${path}`, {
      headers: { origin: baseURL! },
      data: { email: "ana", code: "1" },
    });

    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
  }
});
