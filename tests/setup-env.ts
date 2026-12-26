import { testEnv } from "./test-env";

// Roda antes de cada arquivo de teste.
Object.assign(process.env, testEnv);
