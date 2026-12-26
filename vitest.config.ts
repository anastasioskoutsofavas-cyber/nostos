import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts", "plugin/**/*.test.ts"],
    // A limit for what hangs: a slow computer needs its time.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
