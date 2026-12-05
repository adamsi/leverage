import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const TEST_DB_URL = process.env.TEST_DB_URL ?? "postgresql://postgres@127.0.0.1:5432/leverage_test";
const resolve = {
  alias: {
    "@": fileURLToPath(new URL("./src", import.meta.url)),
    // Next.js guard that throws outside a React Server Component build.
    "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
  },
};

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve,
        test: {
          name: "services",
          include: ["tests/services/**/*.test.ts"],
          env: { DB_URL: TEST_DB_URL, OPENAI_API_KEY: "" },
          globalSetup: ["tests/services/global-setup.ts"],
          fileParallelism: false, // one shared database
        },
      },
    ],
  },
});
