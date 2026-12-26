// Figma reads a plugin's file before it runs any of it, and starts none that holds what looks like an import, a direct
// eval, or either end of an HTML comment, though it stand in a comment or in words.
import { fileURLToPath } from "node:url";
import { build, type Rolldown } from "vite";
import { expect, test } from "vitest";

test("the built plugin holds nothing that Figma refuses to start", async () => {
  const made = await build({ configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)), logLevel: "silent", build: { write: false } });
  const { code } = ([made].flat() as Rolldown.RolldownOutput[])[0].output[0];
  expect(code).toContain("showUI");
  for (const refused of [/(?:^|[^.])\bimport\s*(?:\(|\/[/*])/, /(?:^|[^.])\beval\s*(?:\(|\/[/*])/, /<!--|-->/]) {
    const at = code.search(refused);
    expect(at < 0 ? "" : code.slice(at, at + 80)).toBe("");
  }
});
