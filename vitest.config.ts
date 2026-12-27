import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts", "plugin/**/*.test.ts"],
    // The website reads the starter's looks as text.
    css: { include: /\?raw$/ },
    // A limit for what hangs: a slow computer needs its time.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
