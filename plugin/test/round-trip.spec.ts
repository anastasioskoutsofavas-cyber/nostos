// All the way round, on a project that isn't this one: drawn from its code, changed by hand in Figma, brought back to the
// code by the skill's script, measured there, and drawn again. In the end both sides are the same and nothing is left.
import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement, type ReactElement } from "react";
import { fromFigma } from "../../skills/figma-design-system/scripts/from-figma.mjs";
import { generate, type Settings } from "../../skills/figma-design-system/scripts/generate.mjs";
import { serve } from "../../test/skill/other-project/serve.mjs";
import fern from "../../test/skill/other-project/settings.mjs";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { textOf, yoursOf } from "../src/yours.ts";
import { standIn } from "./figma.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=Fern", "-c", "user.email=fern@example.com", ...args], { cwd: folder, encoding: "utf8" });
let folder: string;
let aside: string;
let settings: Settings;
let site: Awaited<ReturnType<typeof serve>>;
/** Examples written since. */
let more: Record<string, ReactElement>;
let file: ReturnType<typeof standIn>;

/** Fern in a repository of its own, and its examples as its code is at that moment. */
test.beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "fern-"));
  aside = join(folder, "aside");
  cpSync(here("../../test/skill/other-project/src"), join(folder, "src"), { recursive: true });
  symlinkSync(here("../../node_modules"), join(folder, "node_modules"));
  git("init", "-q");
  git("add", "src");
  git("commit", "-qm", "Fern");
  more = {};
  site = await serve({ tokens, parts, more: () => more });
  settings = { ...fern, folder, out: join(folder, "figma/kit"), storybook: site.address };
  file = standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] });
  Object.assign(globalThis, { figma: file.figma });
});
test.afterEach(() => {
  site.close();
  rmSync(folder, { recursive: true, force: true });
});
const tokens = () => readFileSync(join(folder, "src/tokens.css"), "utf8");
const parts = () => readFileSync(join(folder, "src/parts.css"), "utf8");
const made = async () => (await generate(settings)).kit;
const variable = async (key: string) => (await figma.variables.getLocalVariablesAsync()).find((v) => keyOf(v) === key) as Any;
const put = async (key: string, value: Any) => {
  const v = await variable(key);
  v.setValueForMode(Object.keys(v.valuesByMode)[0], value);
};
const AMBER = { r: 0xb4 / 255, g: 0x53 / 255, b: 0x09 / 255, a: 1 };
/** What the plugin's window hands over. */
const handedOver = async (kit: Awaited<ReturnType<typeof made>>) => {
  file.again();
  const list = await yoursOf(kit);
  return { list, text: textOf(list, kit) };
};
const run = (text: string, what?: "write" | "measure") => fromFigma(settings, text, what, aside);

test("a colour and a size changed in Figma become exactly those two lines, and then nothing is left on either side", async ({ page }) => {
  const before = await made();
  await draw(before);
  await put("Colour light/brand", AMBER);
  await put("Size and type/space-4", 20);
  const { text } = await handedOver(before);

  const said = await run(text);
  expect(said).toContain("--brand goes from var(--teal-600) to #b45309 in the light theme, in src/tokens.css:10");
  expect(said).toContain("--space-4 goes from 1rem to 1.25rem, in src/tokens.css:18");
  expect(said).toMatch(/Nothing is written yet/);
  expect(git("status", "--porcelain", "src")).toBe("");

  expect(await run(text, "write")).toMatch(/^Written in the code:\n/);
  const changed = git("diff", "-U0", "src").split("\n").filter((l) => /^[-+] /.test(l));
  expect(changed).toEqual(["-  --brand: var(--teal-600);", "+  --brand: #b45309;", "-  --space-4: 1rem;", "+  --space-4: 1.25rem;"]);

  const measured = await run(text, "measure");
  expect(measured).toMatch(/^Both changes are in the code\./);
  expect(measured).not.toMatch(/Not in the code yet|Also changed/);
  // A page with a picture of each look that is another now, before and after: under its part, as many beside each other as there is room for.
  await page.goto(pathToFileURL(/\S+measured\.html/.exec(measured)![0]).href);
  const looks = (part: string) => page.locator("section", { has: page.getByRole("heading", { level: 2, name: part, exact: true }) }).getByRole("article");
  await expect(looks("Card").getByRole("heading", { level: 3 })).toHaveText(["Theme=Light", "Theme=Dark"]);
  await expect(looks("Button").getByRole("heading", { level: 3, name: "Theme=Light, Size=Small", exact: true })).toBeVisible();
  const [first, second] = await Promise.all([0, 1].map((n) => looks("Button").nth(n).boundingBox()));
  expect(second!.x).toBeGreaterThan(first!.x + first!.width);
  expect(second!.y + second!.height).toBeCloseTo(first!.y + first!.height);
  expect(await page.locator("img").evaluateAll((all) => all.filter((img) => !(img as HTMLImageElement).naturalWidth).length)).toBe(0);
  expect(existsSync(join(folder, "figma/kit"))).toBe(false);

  git("commit", "-qam", "From Figma");
  const after = await made();
  // What the plugin says of the next kit: theirs is the code's by now, and only the stamp and what is written about a token are new.
  file.again();
  const next = await plan(after);
  expect(next.filter((c) => c.what === "yours" || c.what === "by hand")).toEqual([]);
  await draw(after);
  file.again();
  expect(await plan(after)).toEqual([]);
  expect((await handedOver(after)).list).toMatchObject({ drawn: after.commit, changes: [], stays: [] });
  // The same list again finds all of it there.
  expect(await run(text)).toMatch(/^Both changes are in the code already\./);
});

test("a part changed in Figma is said by its part and in the code's own names, and once that is written by hand nothing is left on either side", async () => {
  const before = await made();
  await draw(before);
  for (const f of ["Regular", "Bold"]) await figma.loadFontAsync({ family: "Nunito Sans", style: f });
  const at = (key: string) => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);
  const brand = async (theme: string) => figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", await variable(`Colour ${theme.toLowerCase()}/brand`));
  for (const theme of ["Light", "Dark"]) {
    // A token taken for another, one that was typed over, a line where there was none, and larger words.
    const button = at(`button/Theme=${theme}, Size=Large`);
    for (const side of ["paddingLeft", "paddingRight"]) button.setBoundVariable(side, await variable("Size and type/space-4"));
    const card = at(`card/Theme=${theme}`);
    card.itemSpacing = 12;
    for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"]) card.setBoundVariable(corner, await variable("Size and type/radius-2"));
    const small = at(`button/Theme=${theme}, Size=Small`);
    small.strokes = [await brand(theme === "Light" ? "Dark" : "Light")];
    small.strokes = [await brand(theme)];
    small.strokeWeight = 2;
  }
  const { list, text } = await handedOver(before);
  expect(list.stays).toEqual([]);
  const lines = [
    "Button, Size=Small: line goes from nothing to --brand, with line's side inside and line's width 2. 2 other looks have nothing there too: ask whether all of Button should change",
    "Button, Size=Large: left padding goes from --space-6 to --space-4",
    "Button, Size=Large: right padding goes from --space-6 to --space-4",
    "Card: gap goes from --space-4 to 12",
    "Card: corners go from --radius-4 to --radius-2",
  ];
  const said = await run(text);
  expect(said).toContain(`5 changes were made in Figma.\n\nThese are in the parts themselves, to be written there by hand:\n${lines.map((l) => `- ${l}`).join("\n")}\n`);

  // What an agent writes then: the gap as the token that comes to what was typed.
  const [small, large, card] = [
    ["border: 0; border-radius: var(--radius-2); padding: var(--space-2) var(--space-4);", "border: 2px solid var(--brand); border-radius: var(--radius-2); padding: var(--space-2) var(--space-4);"],
    ["padding: var(--space-3) var(--space-6); font-size", "border: 0; padding: var(--space-3) var(--space-4); font-size"],
    ["gap: var(--space-4); width: var(--card-width); padding: var(--space-6); border: 1px solid var(--edge); border-radius: var(--radius-4);", "gap: var(--space-3); width: var(--card-width); padding: var(--space-6); border: 1px solid var(--edge); border-radius: var(--radius-2);"],
  ];
  const written = [small, large, card].reduce((css, [from, to]) => (expect(css).toContain(from), css.replace(from, to)), parts());
  writeFileSync(join(folder, "src/parts.css"), written);
  const measured = await run(text, "measure");
  expect(measured).toMatch(/^All 5 changes are in the code\./);
  expect(measured).not.toMatch(/Not in the code yet|Also changed/);

  git("commit", "-qam", "From Figma");
  const after = await made();
  file.again();
  expect((await plan(after)).filter((c) => c.what === "yours" || c.what === "by hand")).toEqual([]);
  await draw(after);
  file.again();
  expect(await plan(after)).toEqual([]);
  expect((await handedOver(after)).list).toMatchObject({ drawn: after.commit, changes: [], stays: [] });
  expect(at("card/Theme=Dark").boundVariables.itemSpacing.id).toBe((await variable("Size and type/space-3")).id);
});

test("a size and a colour someone made in Figma become tokens of the code, and go on as those in the file", async () => {
  const before = await made();
  await draw(before);
  const at = (key: string) => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);
  // Where Figma offers to put a new one, whatever it is: with the colours that come first.
  const groups = await figma.variables.getLocalVariableCollectionsAsync();
  const [space, warning] = (["FLOAT", "COLOR"] as const).map((type, i) => figma.variables.createVariable(["Space/5", "Warning"][i], groups.find((c) => c.name === "Colour light")!, type)) as Any[];
  space.setValueForMode(Object.keys(space.valuesByMode)[0], 20);
  warning.setValueForMode(Object.keys(warning.valuesByMode)[0], AMBER);
  for (const theme of ["Light", "Dark"]) {
    at(`card/Theme=${theme}`).setBoundVariable("itemSpacing", space);
    at(`button/Theme=${theme}, Size=Large`).fills = [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", warning)];
  }
  const { list, text } = await handedOver(before);
  expect(list.stays).toEqual([]);
  const said = await run(text);
  expect(said).toContain(`4 changes were made in Figma.

These are new tokens, to be written by hand:
- "Space/5" as --space-5: 1.25rem, beside --space-6 in src/tokens.css:19
- "Warning" as --warning: #b45309

These are in the parts themselves, to be written there by hand:
- Button, Size=Large: fill goes from --brand to "Warning"
- Card: gap goes from --space-4 to "Space/5"
`);

  writeFileSync(join(folder, "src/tokens.css"), tokens().replace("  --space-6: 1.5rem;", "  --space-5: 1.25rem;\n  --space-6: 1.5rem;\n  --warning: #b45309;"));
  const css = parts().replace("gap: var(--space-4); width", "gap: var(--space-5); width").replace("padding: var(--space-3) var(--space-6); font-size", "background: var(--warning); padding: var(--space-3) var(--space-6); font-size");
  writeFileSync(join(folder, "src/parts.css"), css);
  const measured = await run(text, "measure");
  expect(measured).toMatch(/^All 4 changes are in the code\./);
  expect(measured).not.toMatch(/Not in the code yet|Also changed/);

  git("commit", "-qam", "From Figma");
  const after = await made();
  file.again();
  const next = await plan(after);
  expect(next.filter((c) => c.what === "yours" || c.what === "by hand")).toEqual([]);
  expect(next.map((c) => c.says).filter((s) => s.includes("someone made"))).toEqual(["space/5 in Size and type: Space/5, which someone made, is the code's from now on", "warning in Colour light: Warning, which someone made, is the code's from now on"]);
  await draw(after);
  file.again();
  expect(await plan(after)).toEqual([]);
  expect((await handedOver(after)).list).toMatchObject({ drawn: after.commit, changes: [], stays: [] });
  expect([keyOf(space), keyOf(warning), at("card/Theme=Dark").boundVariables.itemSpacing.id]).toEqual(["Size and type/space-5", "Colour light/warning", space.id]);
  expect(await run(text)).toMatch(/^All 4 changes are in the code already\./);
});

test("a size of a part that someone made in Figma becomes one of the code's, and goes on as that in the file", async () => {
  const before = await made();
  await draw(before);
  for (const f of ["Regular", "Bold"]) await figma.loadFontAsync({ family: "Nunito Sans", style: f });
  const at = (key: string) => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);
  const huge = (theme: string) => at("button").children.find((n: Any) => n.name === `Theme=${theme}, Size=Huge`);
  for (const theme of ["Light", "Dark"]) {
    const mine = Object.assign(at(`button/Theme=${theme}, Size=Large`).double(), { name: `Theme=${theme}, Size=Huge` });
    for (const side of ["paddingTop", "paddingBottom"]) mine.setBoundVariable(side, await variable("Size and type/space-4"));
    mine.children[0].fontSize = 24;
  }
  // And uses it in a design of their own.
  const [mine, used] = [huge("Light"), huge("Light").createInstance()];
  const { list, text } = await handedOver(before);
  expect(list.stays).toEqual([]);
  const said = await run(text);
  expect(said).toContain(`4 changes were made in Figma.

These are in the parts themselves, to be written there by hand:
- Button, Size="Huge" is new, made from Size=Large
- Button, Size="Huge": top padding goes from --space-3 to --space-4
- Button, Size="Huge": bottom padding goes from --space-3 to --space-4
- Button, Size="Huge", label: text style goes from Button, large to none of the kit's, with font family --font-ui, font weight --weight-strong, font size 24, line height --leading-2 and letter spacing 0
`);

  // What an agent writes then: the size in the stylesheet, an example of it, and its name in the settings.
  writeFileSync(join(folder, "src/parts.css"), parts().replace("\n\n.fern-card {", "\n.fern-button--huge { padding: var(--space-4) var(--space-6); font-size: 1.5rem; line-height: var(--leading-2); }\n\n.fern-card {"));
  more = { "forms-button--huge": createElement("button", { type: "button", className: "fern-button fern-button--huge" }, "Save") };
  const [button, ...others] = settings.parts;
  const style = (look: Record<string, string>) => (look.Size === "Small" ? "Button" : `Button, ${look.Size.toLowerCase()}`);
  settings = { ...settings, parts: [{ ...button, looks: { ...button.looks, Size: ["Small", "Large", "Huge"] }, tree: { ...button.tree, layers: [{ ...button.tree.layers![0], style }] } }, ...others] };
  const measured = await run(text, "measure");
  expect(measured).toMatch(/^All 4 changes are in the code\./);
  expect(measured).not.toMatch(/Not in the code yet|Also changed/);

  git("commit", "-qam", "From Figma");
  const after = await made();
  file.again();
  const next = await plan(after);
  expect(next.filter((c) => c.what === "yours" || c.what === "by hand")).toEqual([]);
  expect(next.map((c) => c.says).filter((s) => s.includes("someone made"))).toEqual(["Light", "Dark"].map((t) => `Button, Theme=${t}, Size=Huge: Theme=${t}, Size=Huge, which someone made, is the code's from now on`));
  await draw(after);
  file.again();
  expect(await plan(after)).toEqual([]);
  expect((await handedOver(after)).list).toMatchObject({ drawn: after.commit, changes: [], stays: [] });
  expect([at("button/Theme=Light, Size=Huge").id, at("button").children.length, (await used.getMainComponentAsync()).id]).toEqual([mine.id, 6, mine.id]);
  expect(await run(text)).toMatch(/^All 4 changes are in the code already\./);
});

test("a colour both themes share is written once both were changed, and is asked about when only one was", async () => {
  const kit = await made();
  await draw(kit);
  await put("Colour light/teal-600", AMBER);
  const alone = await run((await handedOver(kit)).text);
  expect(alone).toContain("src/tokens.css:3 gives --teal-600 its value in both themes, and only the light one was changed.");
  expect(alone).not.toContain("--write");
  await put("Colour dark/teal-600", AMBER);
  const { text } = await handedOver(kit);
  expect(await run(text)).toContain("--teal-600 goes from #0f766e to #b45309, in src/tokens.css:3");
  await run(text, "write");
  expect(tokens()).toContain("--teal-600: #b45309;");
  expect(await run(text, "measure")).toMatch(/^The change is in the code\./);
});

test("when the code changed the same thing since, both values are said and nothing is written over it", async () => {
  const kit = await made();
  await draw(kit);
  await put("Size and type/space-4", 20);
  const { text } = await handedOver(kit);
  writeFileSync(join(folder, "src/tokens.css"), tokens().replace("--space-4: 1rem", "--space-4: 1.125rem"));
  git("commit", "-qam", "Wider");
  const said = await run(text);
  expect(said).toContain("--space-4 was 16 when the file was drawn. It is 18 in the code now, and 20 in Figma");
  await expect(run(text, "write")).rejects.toThrow(/^There is nothing here that can be written without a person/);
  expect(git("status", "--porcelain", "src")).toBe("");
});

test("nothing is written over work that isn't in a commit, or before it was said", async () => {
  const kit = await made();
  await draw(kit);
  await put("Size and type/space-4", 20);
  const { text } = await handedOver(kit);
  await expect(run(text, "write")).rejects.toThrow(/^Run this without --write first/);
  await expect(run(text, "measure")).rejects.toThrow(/^Run this without --measure first/);
  await run(text);
  writeFileSync(join(folder, "src/tokens.css"), `${tokens()}/* mine */\n`);
  await expect(run(text, "write")).rejects.toThrow(/^The code has changes that aren't in a commit[\s\S]*src\/tokens\.css/);
  expect(tokens()).toContain("--space-4: 1rem");
  // What was there before stays the measure, though the script is run again on the way.
  git("commit", "-qam", "Mine");
  await run(text);
  await run(text, "write");
  await run(text);
  expect(await run(text, "measure")).toMatch(/^The change is in the code\./);
});

test("what else the code changed on the way is named, and what isn't there yet", async () => {
  const kit = await made();
  await draw(kit);
  await put("Size and type/space-4", 20);
  await put("Size and type/space-2", 10);
  const { text } = await handedOver(kit);
  await run(text);
  writeFileSync(join(folder, "src/tokens.css"), tokens().replace("--space-4: 1rem", "--space-4: 1.25rem").replace("--space-3: 0.75rem", "--space-3: 1rem"));
  const measured = await run(text, "measure");
  expect(measured).toContain("1 of 2 changes is in the code.");
  expect(measured).toMatch(/Not in the code yet:\n.*--space-2 is 8, and should be 10/);
  expect(measured).toMatch(/Also changed, though nobody asked for it in Figma:\n.*--space-3 goes from 12 to 16/);
  expect(measured).toMatch(/What isn't in the code yet stays in the plugin's list, until it is in the code or is set back in Figma\.$/);
  writeFileSync(join(folder, "src/tokens.css"), tokens().replace("--space-2: 0.5rem", "--space-2: 0.625rem"));
  expect(await run(text, "measure")).toMatch(/The plugin then has nothing of theirs left to bring back\.$/);
});
