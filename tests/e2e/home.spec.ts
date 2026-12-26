import { expect, test } from "@playwright/test";
import { testEnv } from "../test-env";

test("abre em português com o formulário", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prova técnica: posse de domínio por DNS",
  );
  await expect(page.getByLabel("Hostname")).toBeVisible();
});

test("só gera o token com a chave de acesso", async ({ page }) => {
  // Antes da hidratação, o que se digita não chega ao estado do formulário.
  await page.goto("/", { waitUntil: "networkidle" });
  const generate = page.getByRole("button", { name: "1. Gerar token" });
  const record = page.getByText("_qrypt.exemplo.com.br", { exact: true });

  await page.getByLabel("Hostname").fill("exemplo.com.br");
  await generate.click();
  await expect(page.getByText("Chave de acesso incorreta.")).toBeVisible();
  await expect(record).toHaveCount(0);

  await page.getByLabel(/Chave de acesso/).fill(testEnv.PROOF_ACCESS_KEY);
  await generate.click();
  await expect(record).toBeVisible();
});
