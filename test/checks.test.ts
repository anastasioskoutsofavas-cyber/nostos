// What GitHub makes of this repository: its checks, and its pages.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";

const root = new URL("../", import.meta.url);

// It narrows a picture to the page and keeps the height it is given, which squashes it.
test("no README gives a picture a height", () => {
  const pages = ["", "plugin/", "starter/", "skills/figma-design-system/"].map((folder) => new URL(`${folder}README.md`, root));
  expect(pages.filter((page) => !existsSync(page))).toEqual([]);
  expect(pages.flatMap((page) => readFileSync(page, "utf8").match(/<img[^>]*>/g) ?? []).filter((img) => /\sheight=/.test(img))).toEqual([]);
});

// It runs the browser's tests in parts, each with files of its own: none is left out, and none runs twice.
test("each browser test runs in exactly one part of the checks", () => {
  const checks = readFileSync(new URL(".github/workflows/checks.yml", root), "utf8");
  const parts = [...checks.matchAll(/^ +files: (.+)$/gm)].map(([, files]) => files.trim().split(" "));
  const tests = ["plugin", "test"].flatMap((folder) =>
    readdirSync(new URL(folder, root), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".spec.ts")).map((file) => `${folder}/${file}`));
  expect([parts.length, tests.length > 10]).toEqual([5, true]);
  // As the command reads them: each is a pattern for a part of the path.
  for (const file of tests) expect(parts.filter((files) => files.some((f) => new RegExp(f).test(file))), file).toHaveLength(1);
});
