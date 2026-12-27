// What the skill measures, on small pages of its own; the plugin's window; the starter, as built; and the website, in the three kinds of browser people open it with.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: ["plugin/**/*.spec.ts", "test/**/*.spec.ts"],
  projects: [
    { name: "chromium" },
    ...(["webkit", "firefox"] as const).map((browserName) => ({ name: browserName, use: { browserName }, testMatch: "test/website/**/*.spec.ts" })),
  ],
  fullyParallel: true,
  reporter: "line",
  // Limits for what hangs: a slow computer needs its time.
  timeout: 120_000,
  expect: { timeout: 15_000 },
});
