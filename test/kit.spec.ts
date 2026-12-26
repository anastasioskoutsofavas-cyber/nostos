// The kit that lies ready in the starter is what its code gives today.
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "kit-"));
test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

test("the kit in the starter is the one its code gives", () => {
  test.setTimeout(600_000);
  const settings = new URL("../starter/figma/settings.mjs", import.meta.url).href;
  writeFileSync(join(folder, "settings.mjs"), `import settings from ${JSON.stringify(settings)};\nexport default { ...settings, out: ${JSON.stringify(join(folder, "kit"))} };\n`);
  const said = execFileSync("node", [here("../skills/figma-design-system/scripts/generate.mjs"), join(folder, "settings.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  // Its size, and nothing to explain to whoever makes it for the first time.
  expect(said.trimEnd().split("\n")).toEqual([expect.stringMatching(/^\S*kit: \d+ variables, \d+ parts in \d+ looks, from \w+\.$/)]);
  const [now, lies] = [join(folder, "kit"), here("../starter/figma/kit")].map((kit) => ({
    // Only the commit it names may be another one: a commit can get a new name on its way here.
    kit: { ...JSON.parse(readFileSync(join(kit, "kit.json"), "utf8")), commit: "" },
    pictures: readdirSync(join(kit, "pictures")).sort(),
  }));
  // Two kinds of computer set the same letters a few hundredths of a pixel apart. Less than a tenth is the same size.
  type Size = { width: number; height: number };
  const sizes = (made: { kit: { components: { variants: { size: Size }[] }[] } }) => made.kit.components.flatMap((c) => c.variants.map((v) => v.size));
  sizes(now).forEach((size, i) => {
    const its = sizes(lies)[i];
    for (const way of ["width", "height"] as const) if (its && Math.abs(size[way] - its[way]) < 0.1) size[way] = its[way];
  });
  expect(now).toEqual(lies);
});
