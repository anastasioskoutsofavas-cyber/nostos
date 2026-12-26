// The skill and the plugin are for any project: nothing in them names this one, or the marks it puts on its parts, but
// for the address they are found at.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const root = fileURLToPath(new URL("../../", import.meta.url));
const HOME = "https://github.com/anastasioskoutsofavas-cyber/nostos/tree/main/";
const files = ["skills/figma-design-system", "plugin"].flatMap((folder) =>
  readdirSync(`${root}${folder}`, { recursive: true, encoding: "utf8" }).filter((f) => /\.(m?js|ts|html|json|md)$/.test(f) && !/^(test|dist)\/|README\.md$/.test(f)).map((f) => `${folder}/${f}`),
);

test("nothing in them names the system they were made for", () => {
  expect(files.length).toBeGreaterThan(15);
  const found = files.flatMap((f) => readFileSync(`${root}${f}`, "utf8").replaceAll(HOME, "").split("\n").filter((l) => /tasos|data-part|data-theme|outboxed/i.test(l)).map((l) => `${f}: ${l.trim()}`));
  expect(found).toEqual([]);
});
