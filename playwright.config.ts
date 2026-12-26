import { defineConfig, devices } from "@playwright/test";
import { testEnv } from "./tests/test-env";

const baseURL = testEnv.APP_URL;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, locale: "pt-BR", trace: "retain-on-failure" },
  projects: [
    // O leitor usa o celular; o emissor, o computador.
    { name: "celular", use: devices["Pixel 7"] },
    { name: "computador", use: devices["Desktop Chrome"] },
  ],
  webServer: {
    command: `pnpm build && pnpm start --port ${new URL(baseURL).port}`,
    url: baseURL,
    env: testEnv,
    // Um servidor já aberto estaria usando o ambiente real da máquina.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
