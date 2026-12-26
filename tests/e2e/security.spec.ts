import { expect, test } from "@playwright/test";

test("as páginas saem com a política de segurança", async ({ request }) => {
  const headers = (await request.get("/")).headers();

  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("same-origin");
});

test("a rota de saída não informa de onde o leitor veio", async ({
  request,
}) => {
  const response = await request.get("/go/550e8400-e29b-41d4-a716-446655440000");

  expect(response.headers()["referrer-policy"]).toBe("no-referrer");
});

test("recusa alteração vinda de outro site ou sem origem", async ({
  request,
}) => {
  const attempts = [{ origin: "https://golpe.example" }, undefined];

  for (const headers of attempts) {
    const response = await request.post("/", { headers, data: "x" });

    expect(response.status()).toBe(403);
    expect(await response.json()).toMatchObject({
      error: { code: "INVALID_ORIGIN" },
    });
  }
});

test("a política libera a própria página e bloqueia outros sites", async ({
  page,
}) => {
  const blocked: string[] = [];
  await page.exposeFunction("reportViolation", (violation: string) => {
    blocked.push(violation);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      const report = window as unknown as {
        reportViolation(violation: string): void;
      };
      report.reportViolation(event.blockedURI);
    });
  });

  // O botão só responde depois de hidratado, o que depende dos scripts.
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "1. Gerar token" }).click();
  await expect(page.getByText("Chave de acesso incorreta.")).toBeVisible();
  expect(blocked).toEqual([]);

  // Confirma que o bloqueio existe, e que o teste acima o perceberia.
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.src = "https://golpe.example/x.js";
    document.body.append(script);
  });
  await expect.poll(() => blocked).toEqual(["https://golpe.example/x.js"]);
});
