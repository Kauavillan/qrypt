import { expect, test, type Page } from "@playwright/test";
import { expectComfortableControls } from "./auth-helpers";

const NAME = "Ana Souza";
const EMAIL = "ana@exemplo.com.br";
const PASSWORD = "uma senha bem comprida";
const CODE = "042917";
const INVALID =
  "Código inválido ou vencido. Digite de novo ou peça um novo.";

/**
 * Responde às rotas do cadastro no próprio navegador: o ambiente de teste não
 * tem banco nem envia e-mail. Devolve os corpos recebidos.
 */
async function stubApi(page: Page) {
  const received = { otp: [] as unknown[], account: [] as unknown[] };
  await page.route("**/api/auth/otp", async (route) => {
    received.otp.push(route.request().postDataJSON());
    await route.fulfill({ json: { resendAfterSeconds: 60 } });
  });
  await page.route("**/api/auth/account", async (route) => {
    const body = route.request().postDataJSON() as { code: string };
    received.account.push(body);
    if (body.code === CODE) return route.fulfill({ status: 204 });
    await route.fulfill({
      status: 400,
      json: { error: { code: "INVALID_CODE", message: INVALID } },
    });
  });
  return received;
}

const nameField = (page: Page) => page.getByLabel("Nome");
const emailField = (page: Page) => page.getByLabel("E-mail");
const passwordField = (page: Page) =>
  page.getByLabel("Senha", { exact: true });
const confirmationField = (page: Page) => page.getByLabel("Confirmar senha");
const codeField = (page: Page) => page.getByLabel("Código de uso único");
const proceed = (page: Page) =>
  page.getByRole("button", { name: "Continuar" });
const create = (page: Page) =>
  page.getByRole("button", { name: "Criar conta" });
const resend = (page: Page) =>
  page.getByRole("button", { name: "Reenviar código" });
// O botão só responde depois de a página hidratar.
const open = (page: Page) =>
  page.goto("/cadastro", { waitUntil: "networkidle" });

async function fillDetails(page: Page) {
  await nameField(page).fill(NAME);
  await emailField(page).fill(EMAIL);
  await passwordField(page).fill(PASSWORD);
  await confirmationField(page).fill(PASSWORD);
}

async function askForCode(page: Page) {
  await open(page);
  await fillDetails(page);
  await proceed(page).click();
  await expect(codeField(page)).toBeFocused();
}

test("cria a conta com os dados e o código", async ({ page }) => {
  const received = await stubApi(page);
  await open(page);
  await fillDetails(page);
  await nameField(page).fill("  Ana Souza ");
  await emailField(page).fill("  Ana@Exemplo.com.br ");
  await confirmationField(page).press("Enter");

  await expect(
    page.getByRole("heading", { name: "Confirme seu e-mail" }),
  ).toBeVisible();
  await expect(page.getByText(EMAIL)).toBeVisible();
  // Quem já tem conta não recebe código, e a tela não diz que ele saiu.
  await expect(page.getByText("se já tem, é um aviso")).toBeVisible();
  await expect(codeField(page)).toBeFocused();
  // Nada além do e-mail sai do navegador antes do código.
  expect(received.otp).toEqual([{ email: EMAIL }]);

  await codeField(page).fill("000000");
  await create(page).click();
  await expect(page.getByRole("alert").filter({ hasText: INVALID })).toBeVisible();
  await expect(codeField(page)).toHaveValue("");
  await expect(codeField(page)).toBeFocused();

  // Um código colado com espaços ainda vale.
  await codeField(page).fill("042 917");
  await expect(codeField(page)).toHaveValue(CODE);
  await create(page).click();

  await expect(
    page.getByRole("heading", { name: "Conta criada" }),
  ).toBeFocused();
  expect(received.account.at(-1)).toEqual({
    name: NAME,
    email: EMAIL,
    password: PASSWORD,
    code: CODE,
  });
  await page.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("um novo cadastro começa em branco", async ({ page }) => {
  await stubApi(page);
  await askForCode(page);
  await codeField(page).fill(CODE);
  await create(page).click();
  await page.getByRole("link", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByRole("link", { name: "Criar conta" }).click();

  await expect(
    page.getByRole("heading", { name: "Criar conta" }),
  ).toBeVisible();
  await expect(nameField(page)).toHaveValue("");
});

test("aponta cada campo que falta, sem pedir o código", async ({ page }) => {
  const received = await stubApi(page);
  await open(page);

  await proceed(page).click();

  await expect(page.getByText("Informe seu nome.")).toBeVisible();
  await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
  await expect(
    page.getByText("A senha precisa ter pelo menos 8 caracteres."),
  ).toBeVisible();
  await expect(nameField(page)).toBeFocused();
  expect(received.otp).toEqual([]);
});

test("não aceita um nome invisível", async ({ page }) => {
  const received = await stubApi(page);
  await open(page);
  await fillDetails(page);
  await nameField(page).fill("\u200B\u3164");

  await proceed(page).click();

  await expect(page.getByText("Informe seu nome.")).toBeVisible();
  expect(received.otp).toEqual([]);
});

test("os campos não mudam durante o envio", async ({ page }) => {
  const { promise: held, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/auth/otp", async (route) => {
    await held;
    await route.fulfill({ json: { resendAfterSeconds: 60 } });
  });
  await open(page);
  await fillDetails(page);

  await proceed(page).click();
  for (const field of [nameField, emailField, passwordField]) {
    await expect(field(page)).not.toBeEditable();
  }

  release();
  await expect(codeField(page)).toBeVisible();
});

test("exige a mesma senha nos dois campos", async ({ page }) => {
  const received = await stubApi(page);
  await open(page);
  await fillDetails(page);
  await confirmationField(page).fill(`${PASSWORD}!`);

  await proceed(page).click();

  await expect(page.getByText("As senhas não são iguais.")).toBeVisible();
  await expect(confirmationField(page)).toBeFocused();
  expect(received.otp).toEqual([]);
});

test("volta aos dados sem perdê-los", async ({ page }) => {
  await stubApi(page);
  await askForCode(page);

  await page.getByRole("button", { name: "Corrigir os dados" }).click();

  await expect(nameField(page)).toBeFocused();
  await expect(nameField(page)).toHaveValue(NAME);
  await expect(emailField(page)).toHaveValue(EMAIL);
  await expect(passwordField(page)).toHaveValue(PASSWORD);
  await expect(confirmationField(page)).toHaveValue(PASSWORD);
});

test("não envia um código incompleto", async ({ page }) => {
  const received = await stubApi(page);
  await askForCode(page);

  await codeField(page).fill("123");
  await create(page).click();

  await expect(page.getByText("Informe os 6 dígitos do código.")).toBeVisible();
  expect(received.account).toEqual([]);
});

test("reenvia só depois da contagem", async ({ page }) => {
  await page.clock.install();
  const received = await stubApi(page);
  await askForCode(page);

  await expect(resend(page)).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("Você poderá reenviar em 60 s.")).toBeVisible();
  await resend(page).click({ force: true });
  expect(received.otp).toHaveLength(1);

  for (let second = 0; second < 60; second += 1) {
    await page.clock.runFor(1000);
  }
  await expect(resend(page)).not.toHaveAttribute("aria-disabled", "true");
  await resend(page).click();

  await expect(page.getByRole("status")).toHaveText(
    "Enviamos um novo e-mail. Um código anterior deixou de valer.",
  );
  expect(received.otp).toHaveLength(2);
});

test("a contagem segue o relógio, mesmo com a página parada", async ({
  page,
}) => {
  await page.clock.install();
  await stubApi(page);
  await askForCode(page);

  // Como ao voltar do aplicativo de e-mail: o tempo passou de uma vez só.
  await page.clock.fastForward("01:00");

  await expect(resend(page)).not.toHaveAttribute("aria-disabled", "true");
});

test("um pedido recente leva direto ao código", async ({ page }) => {
  await page.route("**/api/auth/otp", (route) =>
    route.fulfill({
      status: 429,
      headers: { "Retry-After": "30" },
      json: {
        error: {
          code: "CODE_RECENTLY_SENT",
          message:
            "Um código foi enviado há pouco. Aguarde antes de pedir outro.",
        },
      },
    }),
  );

  await askForCode(page);

  await expect(page.getByRole("status")).toHaveText(
    "Um e-mail foi enviado há pouco. Confira a sua caixa de entrada.",
  );
  await expect(codeField(page)).toHaveAccessibleDescription(
    /enviado há pouco/,
  );
  await expect(page.getByText(/reenviar em (30|29) s/)).toBeVisible();
});

test("mostra a falha do pedido sem sair dos dados", async ({ page }) => {
  await page.route("**/api/auth/otp", (route) =>
    route.fulfill({ status: 502, body: "<html>erro</html>" }),
  );
  await open(page);
  await fillDetails(page);

  await proceed(page).click();

  await expect(
    page.getByText("Não foi possível concluir. Tente novamente em instantes."),
  ).toBeVisible();
  await expect(emailField(page)).toBeFocused();
});

test("uma falha que não é do código mantém o que foi digitado", async ({
  page,
}) => {
  await stubApi(page);
  await askForCode(page);
  await page.route("**/api/auth/account", (route) => route.abort());

  await codeField(page).fill(CODE);
  await create(page).click();

  await expect(page.getByText("Não foi possível concluir.")).toBeVisible();
  await expect(codeField(page)).toHaveValue(CODE);
  await expect(codeField(page)).not.toHaveAttribute("aria-invalid", "true");
});

test("não aceita outra ação enquanto confere o código", async ({ page }) => {
  const received = await stubApi(page);
  await askForCode(page);
  const { promise: held, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/auth/account", async (route) => {
    await held;
    await route.fulfill({ status: 204 });
  });

  await codeField(page).fill(CODE);
  await create(page).click();
  const back = page.getByRole("button", { name: "Corrigir os dados" });
  await expect(back).toHaveAttribute("aria-disabled", "true");
  await back.click({ force: true });
  await expect(codeField(page)).toBeVisible();

  release();
  await expect(
    page.getByRole("heading", { name: "Conta criada" }),
  ).toBeVisible();
  expect(received.otp).toHaveLength(1);
});

test("os controles do cadastro têm 44 px e nada passa da largura", async ({
  page,
}) => {
  await stubApi(page);
  await open(page);
  await expectComfortableControls(page);

  await askForCode(page);
  await expectComfortableControls(page);
});
