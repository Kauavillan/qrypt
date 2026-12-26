import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "./eslint-rules/boundaries.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    plugins: { qrypt: { rules: { boundaries } } },
    rules: { "qrypt/boundaries": "error" },
  },
  {
    // Só o logger limpa o que escreve; o resto passa por ele.
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/server/shared/logger.ts",
      "src/instrumentation-node.ts",
      "**/*.test.{ts,tsx}",
    ],
    rules: { "no-console": "error" },
  },
  {
    files: ["src/server/modules/*/**/{domain,application}/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-globals": ["error", "fetch", "process"],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
