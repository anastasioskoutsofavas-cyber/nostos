// What the skill measures, on small pages of its own; the plugin's window; and the starter, as built.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: ["plugin/**/*.spec.ts", "test/**/*.spec.ts"],
  fullyParallel: true,
  reporter: "line",
  // Limits for what hangs: a slow computer needs its time.
  timeout: 120_000,
  expect: { timeout: 15_000 },
});
