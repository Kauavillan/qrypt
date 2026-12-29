import { expect, type Page } from "@playwright/test";

/** Todos os campos, botões e links do formulário têm área de toque suficiente. */
export async function expectComfortableControls(page: Page) {
  const controls = await page
    .locator("main :is(button, input, a)")
    .filter({ visible: true })
    .all();
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
