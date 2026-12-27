// The promise, kept from the download itself: unpacked by someone who has only that, drawn, a colour and a time changed
// in Figma, and brought back by the skill's script as the two lines they are.
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { draw, plan } from "../plugin/src/draw.ts";
import { keyOf } from "../plugin/src/keys.ts";
import { textOf, yoursOf } from "../plugin/src/yours.ts";
import { standIn } from "../plugin/test/figma.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "starter-"));
test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** Every file in a folder, from there. */
const inside = (at: string) => readdirSync(at, { recursive: true, encoding: "utf8" }).filter((f) => statSync(join(at, f)).isFile());
/** What a README says is there: its links that lead nowhere else, and the paths it writes as code. */
const named = (readme: string) => [
  ...[...readme.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)].map(([, link]) => link.replace(/#.*/, "")),
  ...[...readme.matchAll(/`((?:\.?[\w-]+\/)+[\w.-]*|[\w-]+\.(?:md|css|json|mjs|txt|html))`/g)].map(([, path]) => path),
];

test("each download has what its README names, and nothing that only this repository needs", () => {
  const out = join(folder, "all");
  execFileSync("node", [here("../scripts/release.mjs"), out]);
  const folders = readdirSync(out).filter((f) => !f.endsWith(".zip"));
  expect(folders).toHaveLength(3);
  for (const name of folders) {
    const files = inside(join(out, name));
    expect(files.filter((f) => /(^|\/)(test|node_modules|storybook-static|\.DS_Store)(\/|$)|\.(test|spec)\.ts$/.test(f))).toEqual([]);
    expect(files).toEqual(expect.arrayContaining(["LICENSE", "README.md"]));
  }
  const starter = join(out, folders.find((f) => f.endsWith("-starter"))!);
  const readme = readFileSync(join(starter, "README.md"), "utf8");
  expect(named(readme).filter((path) => !existsSync(join(starter, path)))).toEqual([]);
  expect(named(readme).length).toBeGreaterThan(12);
  expect(readme).not.toContain("<!--");
});

test("in the repository, the starter's README leads to where the plugin and the skill are there", () => {
  const readme = readFileSync(here("../starter/README.md"), "utf8");
  const said = /<!-- in the repository -->([\s\S]*?)<!-- in both -->/.exec(readme)![1];
  expect(named(said).filter((path) => path.startsWith("../"))).toHaveLength(2);
  expect(named(said).filter((path) => path.startsWith("../") && !existsSync(here(`../starter/${path}`)))).toEqual([]);
});

test("a colour and a time changed in Figma are two lines in the starter's tokens", async () => {
  test.setTimeout(600_000);
  execFileSync("node", [here("../scripts/release.mjs"), join(folder, "release")]);
  const zip = readdirSync(join(folder, "release")).find((f) => f.endsWith("-starter.zip"))!;
  execFileSync("unzip", ["-q", join(folder, "release", zip), "-d", folder]);
  const mine = join(folder, zip.replace(".zip", ""));
  const run = (command: string, ...args: string[]) => execFileSync(command, args, { cwd: mine, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const git = (...args: string[]) => run("git", "-c", "user.name=Someone", "-c", "user.email=someone@example.com", ...args);
  // In place of `npm install`: what the checks have installed already.
  symlinkSync(here("../starter/node_modules"), join(mine, "node_modules"));
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "My own copy");

  // Drawn with the kit that lies in the zip, before anything is built.
  const kit = JSON.parse(readFileSync(join(mine, "figma/kit/kit.json"), "utf8"));
  const file = standIn({ fonts: ["Inter Regular", "Inter/Semi Bold", "Inter Medium"] });
  Object.assign(globalThis, { figma: file.figma });
  await draw(kit);
  const theirs = { "Colour light/accent": { value: { r: 0xb4 / 255, g: 0x53 / 255, b: 0x09 / 255, a: 1 }, code: "#b45309" }, "Size and type/time-quick": { value: 180, code: ".18s" } } as Record<string, Any>;
  for (const v of (await figma.variables.getLocalVariablesAsync()) as Any[]) {
    const its = theirs[keyOf(v) ?? ""];
    if (its) v.setValueForMode(Object.keys(v.valuesByMode)[0], its.value);
  }
  file.again();
  writeFileSync(join(folder, "changes.txt"), textOf(await yoursOf(kit), kit));

  // What an agent runs. Of the parts, one is enough here.
  writeFileSync(join(folder, "button.mjs"), `import settings from ${JSON.stringify(join(mine, "figma/settings.mjs"))};\nexport default { ...settings, parts: settings.parts.filter((p) => p.key === "button"), examples: [] };\n`);
  const script = (...args: string[]) => run("node", ".claude/skills/figma-design-system/scripts/from-figma.mjs", join(folder, "button.mjs"), join(folder, "changes.txt"), ...args);
  run("npm", "run", "build-storybook");
  const said = script();
  expect(said).toMatch(/--accent goes from #1c1c1a to #b45309 in the light theme, in src\/tokens\.css:\d+/);
  expect(said).toMatch(/--time-quick goes from 120ms to 180ms, in src\/tokens\.css:\d+/);
  script("--write");
  expect(git("diff", "-U0").split("\n").filter((l) => /^[-+] /.test(l))).toEqual(["-  --accent: #1c1c1a;", "+  --accent: #b45309;", "-  --time-quick: 120ms;", "+  --time-quick: 180ms;"]);
  run("npm", "run", "build-storybook");
  expect(script("--measure")).toMatch(/^Both changes are in the code\./);
  file.again();
  expect((await plan({ ...kit, variables: kit.variables.map((v: Any) => ({ ...v, ...theirs[v.key] })) })).filter((c) => c.what === "yours" || c.what === "by hand")).toEqual([]);
});
