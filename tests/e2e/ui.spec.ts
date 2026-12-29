import { expect, test } from "@playwright/test";

const CONTROLS = "a[href], button, input, select, textarea";

test("os controles têm pelo menos 44 px de toque", async ({ page }) => {
  await page.goto("/");

  const controls = await page.locator(CONTROLS).filter({ visible: true }).all();
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});

test("o teclado percorre os controles com foco visível", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const controls = await page.locator(CONTROLS).filter({ visible: true }).all();
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    await expect(control).toHaveCSS("outline-style", "solid");

    // O campo engrossa a própria borda; os demais ganham um contorno afastado.
    if (await control.evaluate((element) => element.matches("input"))) {
      await expect(control).toHaveCSS("outline-width", "1px");
      await expect(control).toHaveCSS("outline-offset", "0px");
      await expect(control).toHaveCSS("border-top-color", "rgb(22, 33, 58)");
    } else {
      await expect(control).toHaveCSS("outline-width", "3px");
    }
  }
});

test("o foco continua no botão depois do envio", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const generate = page.getByRole("button", { name: "1. Gerar token" });

  await generate.press("Enter");
  await expect(page.getByText("Chave de acesso incorreta.")).toBeVisible();
  await expect(generate).toBeFocused();
});

test("as fontes são servidas pelo próprio site", async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== new URL(baseURL!).origin) {
      external.push(request.url());
    }
  });

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("body")).toHaveCSS("font-family", /^atkinson/);
  await expect(page.getByLabel("Hostname")).toHaveCSS(
    "font-family",
    /^atkinsonMono/,
  );
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((font) => font.status === "loaded")
      .map((font) => font.family);
  });

  expect(loaded).toEqual(
    expect.arrayContaining(["atkinson", "atkinsonMono"]),
  );
  expect(external).toEqual([]);
});
