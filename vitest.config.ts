import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    fileParallelism: false,
    include: [
      "src/**/*.test.ts",
      "src/**/*.test.tsx",
      "portal/src/**/*.test.ts",
      "portal/worker/**/*.test.ts",
    ],
  },
});
