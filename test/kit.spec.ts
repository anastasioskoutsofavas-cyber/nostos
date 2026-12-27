// The kit that lies ready in the starter is what its code gives today.
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "kit-"));
test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

test("the kit in the starter is the one its code gives", () => {
  test.setTimeout(600_000);
  const settings = new URL("../starter/figma/settings.mjs", import.meta.url).href;
  const [made, lies] = [join(folder, "kit"), here("../starter/figma/kit")];
  writeFileSync(join(folder, "settings.mjs"), `import settings from ${JSON.stringify(settings)};\nexport default { ...settings, out: ${JSON.stringify(made)} };\n`);
  // In place of the one that lies there, as anyone makes it again, on whichever computer.
  cpSync(lies, made, { recursive: true });
  const said = execFileSync("node", [here("../skills/figma-design-system/scripts/generate.mjs"), join(folder, "settings.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  // Its size, and the one token Figma has nothing for: the starter's README says so too.
  expect(said.trimEnd().split("\n")).toEqual([
    expect.stringMatching(/^\S*kit: \d+ variables, \d+ parts in \d+ looks, from \w+\.$/),
    "--ease isn't a variable: cubic-bezier(.32, .72, 0, 1) is several numbers, and a variable holds one.",
  ]);
  const [now, last] = [made, lies].map((kit) => ({
    // Only the commit it names may be another one: a commit can get a new name on its way here.
    kit: { ...JSON.parse(readFileSync(join(kit, "kit.json"), "utf8")), commit: "" },
    pictures: readdirSync(join(kit, "pictures")).sort(),
  }));
  expect(now).toEqual(last);
});
