import { expect, test } from "@playwright/test";
import { SignJWT } from "jose";

const COOKIE = "qrypt_session";

test("o painel pede o login a quem não entrou", async ({ page }) => {
  await page.goto("/dominios");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("o perfil pede o login a quem não entrou", async ({ page, request }) => {
  await page.goto("/perfil");

  await expect(page).toHaveURL(/\/login$/);
  // A rota também: sem sessão, responde antes de chegar ao banco.
  expect((await request.get("/api/me")).status()).toBe(401);
});

test("os domínios pedem o login a quem não entrou", async ({
  page,
  request,
  baseURL,
}) => {
  const domain = "3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11";
  for (const path of ["/dominios/novo", `/dominios/${domain}`]) {
    await page.goto(path);

    await expect(page).toHaveURL(/\/login$/);
  }

  const headers = { origin: baseURL! };
  const answers = await Promise.all([
    request.get("/api/domains"),
    request.get(`/api/domains/${domain}`),
    request.post("/api/domains", { headers, data: { hostname: "a.com.br" } }),
    request.post(`/api/domains/${domain}/token`, { headers }),
  ]);
  expect(answers.map((answer) => answer.status())).toEqual([
    401, 401, 401, 401,
  ]);
});

test("um cookie forjado não abre o painel", async ({
  page,
  context,
  baseURL,
}) => {
  // Conteúdo válido, assinado com um segredo que não é o do servidor. Se a
  // assinatura não fosse conferida, o pedido chegaria ao banco, que não responde.
  const forged = await new SignJWT({ sv: 1 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("3f0c2f0e-6f55-4a8a-9d6b-0b8d3a2f9c11")
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode("another-secret-00000000000000000"));
  await context.addCookies([{ name: COOKIE, value: forged, url: baseURL! }]);

  await page.goto("/dominios");

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Meus domínios" }),
  ).toHaveCount(0);
});

test("sair apaga o cookie, só a pedido do próprio site", async ({
  request,
  baseURL,
}) => {
  const foreign = await request.delete("/api/auth/session", {
    headers: { origin: "https://golpe.example" },
  });
  const own = await request.delete("/api/auth/session", {
    headers: { origin: baseURL! },
  });

  expect(foreign.status()).toBe(403);
  expect(foreign.headers()["set-cookie"]).toBeUndefined();
  expect(own.status()).toBe(204);
  expect(own.headers()["set-cookie"]).toMatch(/^qrypt_session=;.*Max-Age=0/i);
});
