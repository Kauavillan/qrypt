import "server-only";
import { getEnv } from "@/server/shared/env";
import { redactErrorLogs } from "@/server/shared/logger";

export function protectLogs() {
  redactErrorLogs(console);
}

export function checkEnvironment() {
  try {
    getEnv();
  } catch (error) {
    // O Next só registra a falha e segue de pé; o processo precisa encerrar.
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
