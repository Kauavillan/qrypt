import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url));

const TESTS = "{src,scripts}/**/*.{test,spec}.{ts,tsx}";
const UNIT = "{src,scripts}/**/*.unit.{test,spec}.{ts,tsx}";

export default defineConfig({
  resolve: {
    alias: {
      "@": path("./src"),
      // Fora do Next, o pacote lançaria erro ao ser importado.
      "server-only": path("./node_modules/server-only/empty.js"),
    },
  },
  test: {
    setupFiles: ["./tests/setup-env.ts"],
    projects: [
      { extends: true, test: { name: "unit", include: [UNIT] } },
      {
        extends: true,
        test: {
          name: "integration",
          include: [TESTS],
          exclude: [...configDefaults.exclude, UNIT],
        },
      },
    ],
  },
});
