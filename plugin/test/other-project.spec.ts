// A project that isn't this one, from its stylesheet to its drawing: names, units and a dark theme the skill and the
// plugin have never met, and none of the marks this repository puts on its parts.
import { expect, test } from "@playwright/test";
import { createElement as h } from "react";
import { execFile, execFileSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { check } from "../src/check.ts";
import { compareSizes } from "../src/compare.ts";
import { draw, plan } from "../src/draw.ts";
import { standIn } from "./figma.ts";
import { generate, reportOf } from "../../skills/figma-design-system/scripts/generate.mjs";
import { checkKit, lookName, type Kit, type Layer, type Look } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { inLight } from "../../test/skill/small-kit.ts";
import type { MapLayer, PartMap } from "../../skills/figma-design-system/scripts/parts.mjs";
import { serve } from "../../test/skill/other-project/serve.mjs";
import { Button } from "../../test/skill/other-project/src/parts.mjs";
import settings from "../../test/skill/other-project/settings.mjs";

test.describe.configure({ mode: "serial" });

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=Fern", "-c", "user.email=fern@example.com", ...args], { cwd: folder });
let folder: string;
let made: Awaited<ReturnType<typeof generate>>;
let kit: Kit;

test.beforeAll(async () => {
  // A repository of its own, with a commit to name; Playwright is found through it, as in anyone's project.
  folder = mkdtempSync(join(tmpdir(), "fern-"));
  cpSync(here("../../test/skill/other-project/src"), join(folder, "src"), { recursive: true });
  symlinkSync(here("../../node_modules"), join(folder, "node_modules"));
  git("init", "-q");
  git("add", "src");
  git("commit", "-qm", "Fern");
  const site = await serve();
  try {
    made = await generate({ ...settings, folder, storybook: site.address });
  } finally {
    site.close();
  }
  kit = made.kit;
});
test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

const look = (key: string, name: string) => kit.components.find((c) => c.key === key)!.variants.find((v) => lookName(v.look) === name)!;
const inside = (tree: Layer, name: string) => tree.layers!.find((l) => l.name === name)!;

test("its kit can be drawn: two parts in six looks, each with a picture", () => {
  expect(checkKit(kit, "fern")).toEqual([]);
  expect(kit.components.map((c) => [c.name, c.variants.length])).toEqual([["Button", 4], ["Card", 2]]);
  expect(made.pictures.size).toBe(6);
});

test("its examples are shown several at a time, and the kit is the one it would be if each came after the last", async () => {
  let [open, most] = [0, 0];
  // Each later one is there sooner than the one before.
  let wait = 400;
  const site = await serve({ first: async () => {
    most = Math.max(most, ++open);
    await new Promise((done) => setTimeout(done, (wait = Math.max(0, wait - 40))));
    open--;
  } });
  try {
    const again = await generate({ ...settings, folder, storybook: site.address });
    expect(again.kit).toEqual(kit);
    expect([...again.pictures]).toEqual([...made.pictures]);
  } finally {
    site.close();
  }
  expect(most).toBeGreaterThan(1);
});

test("a font the examples name but don't load stops the kit: its sizes would be another font's", async () => {
  const site = await serve({ fonts: false });
  try {
    await expect(generate({ ...settings, folder, storybook: site.address })).rejects.toThrow(/^Button, Theme=Light, Size=Small: label names Nunito Sans, but the browser drew it in .+\. Load the font in your examples/);
  } finally {
    site.close();
  }
});

test("a font that comes with a computer is drawn in the one a person chose, and all else is as if the code named it", async () => {
  const site = await serve({ tokens: (css) => css.replace('"Nunito Sans", system-ui', "system-ui") });
  const make = (more = {}) => generate({ ...settings, ...more, folder, storybook: site.address });
  try {
    await expect(make()).rejects.toThrow(/^Button, Theme=Light, Size=Small: label can't be drawn\. system-ui comes with a computer.*fonts: \{ "sans-serif"/);
    await expect(make({ fonts: { sans: "Nunito Sans" } })).rejects.toThrow(/^"fonts" in the settings has "sans"/);
    const { kit: chosen } = await make({ fonts: { "sans-serif": "Nunito Sans", monospace: "Never Used" } });
    expect(chosen.chosenFonts).toEqual(["Nunito Sans"]);
    expect(reportOf(chosen)).toContain("Drawn in Nunito Sans, chosen in place of fonts that come with a computer.");
    Object.assign(globalThis, { figma: standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] }).figma });
    await draw(chosen);
    expect(await plan(chosen)).toEqual([]);
    expect((await check(chosen)).unexplained).toEqual([]);
    const font = (k: Kit) => k.variables.find((v) => v.key === "Size and type/font-ui")!;
    expect(font(chosen)).toMatchObject({ value: "Nunito Sans", code: "system-ui, sans-serif", about: expect.stringContaining("Nunito Sans, chosen") });
    Object.assign(font(chosen), { code: font(kit).code, about: font(kit).about });
    expect({ ...chosen, chosenFonts: [] }).toEqual(kit);
  } finally {
    site.close();
  }
});

test("a chosen font this computer doesn't have is waited for, as a commit is: said once, and a check goes on to the rest", async () => {
  const site = await serve({ fonts: false, tokens: (css) => css.replace('"Nunito Sans", system-ui', "system-ui") });
  const lacking = { ...settings, folder, storybook: site.address, fonts: { "sans-serif": "Nowhere Sans" } };
  const waits = ['Nowhere Sans, the font chosen for Figma, isn\'t on this computer. Install it and run this again, or choose another in "fonts": without it, every size would be another font\'s.'];
  const [button, card] = settings.parts;
  const lost = { ...card, tree: { ...card.tree, layers: [{ ...card.tree.layers![0], at: "> .fern-card__titel" }, ...card.tree.layers!.slice(1)] } };
  try {
    const checked = await generate(lacking, { check: true });
    expect(checked.waits).toEqual(waits);
    expect(reportOf(checked.kit)).toEqual([expect.stringMatching(/2 parts in 6 looks/), "Drawn in Nowhere Sans, chosen in place of fonts that come with a computer.", expect.stringMatching(/^--card-fluid/)]);
    await expect(generate(lacking)).rejects.toThrow(new Error(waits[0]));
    const said = (how: object) => generate({ ...lacking, parts: [button, lost] }, how).then(() => ["It made a kit."], (e: Error) => e.message.split("\n"));
    const title = expect.stringMatching(/^Card, Theme=Light: title isn't in its story/);
    expect(await said({})).toEqual([title, ...waits]);
    expect(await said({ check: true })).toEqual([title, 'Nothing stops "Button".']);
  } finally {
    site.close();
  }
});

test("a stop says what to do: no Storybook, an address that isn't one, and a story it doesn't have", async () => {
  const site = await serve();
  const at = (storybook: string, more = {}) => expect(generate({ ...settings, ...more, folder, storybook })).rejects;
  try {
    await at(site.address, { parts: [{ ...settings.parts[0], story: "forms-button--gone" }] }).toThrow(/forms-button--gone, isn't in the Storybook\.\n.*Storybook at http.*running/);
    await at(`${site.address}nothing/`).toThrow(/isn't a Storybook/);
  } finally {
    site.close();
  }
  await at(site.address).toThrow(/^No Storybook is running at http.*Start it/);
});

/** What Fern says when it is made with these settings: a line for each thing that stops it. */
const stops = (address: string, more: object) => generate({ ...settings, ...more, folder, storybook: address }).then(() => ["It made a kit."], (e: Error) => e.message.split("\n"));

test("each part's first problem is said, so that one run names them all, and what stops several is said once", async () => {
  const [button, card] = settings.parts;
  const with_ = (name: string, more: object) => ({ ...card, tree: { ...card.tree, layers: card.tree.layers!.map((l) => (l.name === name ? { ...l, ...more } : l)) } });
  const sites = await Promise.all([serve(), serve({ tokens: (css) => css.replace('"Nunito Sans", system-ui', "system-ui") })]);
  try {
    expect(await stops(sites[0].address, { parts: [{ ...button, tree: { ...button.tree, layers: [{ ...button.tree.layers![0], at: "> em" }] } }, with_("title", { at: "> .fern-card__titel" })] })).toEqual([
      'Button, Theme=Light, Size=Small: label isn\'t in its story: there is no .fern-button > em. Check "at" in its map, or say there that only some looks have it: sometimes: true.',
      'Card, Theme=Light: title isn\'t in its story: there is no .fern-card > .fern-card__titel. Check "at" in its map.',
    ]);
    expect(await stops(sites[0].address, { parts: [button, with_("title", { at: "" }), { ...with_("title", { at: "> [" }), key: "other", name: "Other" }] })).toEqual([
      expect.stringMatching(/^Card, Theme=Light: title's words aren't one piece of text of its own, but 0\. Point "at"/),
      expect.stringMatching(/^Other, Theme=Light: title can't be looked for: \.fern-card > \[ isn't a selector\./),
      'Nothing stops "Button".',
    ]);
    expect(await stops(sites[1].address, {})).toEqual([expect.stringMatching(/^Button, Theme=Light, Size=Small: label can't be drawn\. system-ui comes with a computer/), 'The same stops "Card".']);
  } finally {
    sites.forEach((s) => s.close());
  }
});

test("one story that is given each look's args makes the kit that a story for each look does", async () => {
  const site = await serve({ more: () => ({ "forms-button--any": ({ size }) => h(Button, { size: size as "small" | "large", children: "Save" }) }) });
  try {
    const any = { ...settings.parts[0], story: "forms-button--any", args: ({ Size }: Look) => ({ size: Size.toLowerCase() }) };
    const { kit: other, pictures } = await generate({ ...settings, parts: [any, settings.parts[1]], folder, storybook: site.address });
    expect(other).toEqual({ ...kit, components: [{ ...kit.components[0], story: "forms-button--any" }, kit.components[1]] });
    expect([...pictures]).toEqual([...made.pictures]);
  } finally {
    site.close();
  }
});

test("a part that fills its place is drawn as wide as its map says: its story may give it the whole page", async () => {
  const [button, card] = settings.parts;
  const site = await serve({ parts: (css) => `${css} .fern-card{width:100%}` });
  const wide = async (wide?: boolean | number) => {
    const { kit: its } = await generate({ ...settings, parts: [button, { ...card, tree: { ...card.tree, wide } }], folder, storybook: site.address });
    const { size, tree } = its.components[1].variants[0];
    return [size.width, tree.fields.width?.value, tree.fields.width?.plain, tree.note];
  };
  try {
    const [page] = await wide(true);
    expect(page).toBeGreaterThan(900);
    expect(await wide(280)).toEqual([280, 280, "it fills its place; this is the width it is drawn at", undefined]);
    expect((await wide())[3]).toMatch(/Say in its map how wide to draw it, such as wide: 320, or that it doesn't fill its place, wide: false\.$/);
  } finally {
    site.close();
  }
});

/** Its site with a panel in two sizes, whose drawing, words and button are only there when it is full, and the panel's map. */
const panels = async () => {
  const panel = (size: string, full: boolean) => h("div", { className: `fern-panel ${size}` }, h("i"), full && h("svg", { viewBox: "0 0 8 8" }, h("path", { d: "M0 0h8v8z" })), full && h("p", {}, h("b", {}, "New")), full && h(Button, { children: "Save" } as Parameters<typeof Button>[0]));
  const site = await serve({
    more: () => Object.fromEntries(["small", "large"].flatMap((size) => [true, false].map((full) => [`surfaces-panel--${size}-${full ? "yes" : "no"}`, panel(size, full)]))),
    parts: (css) => `${css} .fern-panel{display:inline-flex;gap:8px;padding:8px;color:var(--copy)} .fern-panel i{width:8px;height:8px;background:var(--copy)} .fern-panel svg{width:8px;height:8px;fill:var(--brand)} .fern-panel.large svg{width:16px;height:16px} .fern-panel p{margin:0;padding:4px;font:700 1rem/1.5rem var(--font-ui)} .fern-panel b{font:inherit}`,
  });
  const more = [{ name: "tick", kind: "shape", at: "> svg" }, { name: "hint", kind: "frame", at: "> p", layers: [{ name: "words", kind: "text", at: "> p > b", prop: "Hint", style: "Hint" }] }, { name: "button", kind: "copy", of: "button", look: ({ Theme }: Look) => ({ Theme, Size: "Small" }) }] as MapLayer[];
  const map = (layers: MapLayer[]): PartMap => ({
    key: "panel", name: "Panel", level: "Molecules", about: "", looks: { Theme: ["Light", "Dark"], Size: ["Small", "Large"], Full: ["No", "Yes"] },
    story: ({ Size, Full }) => `surfaces-panel--${Size}-${Full}`.toLowerCase(), root: ".fern-panel", props: [{ name: "Hint", kind: "TEXT", default: "Soon" }],
    tree: { name: "panel", kind: "frame", layers: [{ name: "dot", kind: "frame", at: "> i" }, ...layers] },
  });
  return { site, more, map };
};

test("a layer that only some looks have is hidden in the others, as it is in the look nearest to each", async () => {
  const { site, more, map } = await panels();
  try {
    const some = more.map((l) => ({ ...l, sometimes: true }));
    // A box of the map's own is there when something in it is: an empty one would leave its gap in the row.
    const boxed = some.map((l) => (l.name === "hint" ? { name: "under", kind: "frame", bare: true, layers: [l] } : l)) as MapLayer[];
    for (const its of [some, boxed]) {
      const { kit: own } = await generate({ ...settings, parts: [settings.parts[0], map(its)], folder, storybook: site.address });
      const layers = (name: string) => own.components[1].variants.find((v) => lookName(v.look) === name)!.tree.layers!;
      for (const look of ["Theme=Light, Size=Small", "Theme=Light, Size=Large", "Theme=Dark, Size=Small", "Theme=Dark, Size=Large"]) {
        const [off, on] = ["No", "Yes"].map((full) => layers(`${look}, Full=${full}`));
        expect([on.map((l) => l.hidden), off.map((l) => l.hidden)]).toEqual([[undefined, undefined, undefined, undefined], [undefined, true, true, true]]);
        expect(off.map((l) => ({ ...l, hidden: undefined }))).toEqual(on.map((l) => ({ ...l, hidden: undefined })));
        const words = its === boxed ? on[2].layers![0].layers![0] : on[2].layers![0];
        expect([on[1].fields.width.value, on[1].fills![0].tie, words.words]).toEqual([look.endsWith("Small") ? 8 : 16, look.startsWith("Theme=Light") ? "Colour light/brand" : "Colour dark/brand", "Soon"]);
      }
      Object.assign(globalThis, { figma: standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] }).figma });
      await draw(own);
      expect(await plan(own)).toEqual([]);
      expect((await check(own)).unexplained).toEqual([]);
      // As wide as in the code, in every look.
      expect((await compareSizes(own)).filter((c) => c.part === "Panel" && !c.ok && c.look.includes("Full=No"))).toEqual([]);
    }
  } finally {
    site.close();
  }
});

test("a layer that some looks don't have, and nobody said it of, stops the kit; so does one that no look has", async () => {
  const { site, more, map } = await panels();
  const [button] = settings.parts;
  try {
    expect(await stops(site.address, { parts: [button, map(more)] })).toEqual([
      'Panel, Theme=Light, Size=Small, Full=No: tick isn\'t in its story: there is no .fern-panel > svg. hint isn\'t in its story: there is no .fern-panel > p. words isn\'t in its story: there is no .fern-panel > p > b. Check "at" in its map, or say there that only some looks have it: sometimes: true.',
      'Nothing stops "Button".',
    ]);
    expect(await stops(site.address, { parts: [button, map(more.map((l) => ({ ...l, sometimes: true, ...(l.name === "tick" ? { at: "> svgs" } : {}) })))] })).toEqual([
      'Panel: tick isn\'t in the story of any of its light looks: there is no .fern-panel > svgs. Check "at" in its map.',
      'Nothing stops "Button".',
    ]);
  } finally {
    site.close();
  }
});

test("the first problem is the first look's, though a later one is there sooner", async () => {
  const [button, card] = settings.parts;
  // Each example is shown twice in the light and the dark, and the small Button's come last.
  const site = await serve({ first: (id) => new Promise((done) => setTimeout(done, id === "forms-button--small" ? 500 : 0)) });
  try {
    expect(await stops(site.address, { parts: [{ ...button, tree: { ...button.tree, layers: [{ ...button.tree.layers![0], at: "> em" }] } }] })).toEqual([expect.stringMatching(/^Button, Theme=Light, Size=Small: label isn't in its story/)]);
    const same = { ...card, tree: { ...card.tree, layers: card.tree.layers!.map((l) => (l.name === "title" ? { ...l, style: "Button" } : l)) } };
    expect(await stops(site.address, { parts: [button, same] })).toEqual([expect.stringMatching(/^Card, Theme=Light: title has the text style Button, but not its size/), 'Nothing stops "Button".']);
  } finally {
    site.close();
  }
});

test("a built Storybook's folder makes the kit its address does, its scripts named .mjs too", async () => {
  const site = await serve();
  const built = join(folder, "built");
  mkdirSync(built);
  const get = async (path: string) => Buffer.from(await (await fetch(site.address + path)).arrayBuffer());
  try {
    const index = await get("index.json");
    for (const id of Object.keys(JSON.parse(String(index)).entries)) writeFileSync(join(built, `${id}.html`), await get(`iframe.html?id=${id}`));
    for (const font of ["nunito-sans-regular.woff2", "nunito-sans-bold.woff2"]) writeFileSync(join(built, font), await get(font));
    writeFileSync(join(built, "iframe.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Fern</title><script type="module" src="./show.mjs"></script></html>');
    writeFileSync(join(built, "show.mjs"), `const story = await fetch(new URLSearchParams(location.search).get("id") + ".html").then((r) => r.text());
const page = new DOMParser().parseFromString(story, "text/html");
document.head.append(...page.head.children);
document.body.append(...page.body.children);
`);
    writeFileSync(join(built, "index.json"), index);
  } finally {
    site.close();
  }
  expect((await generate({ ...settings, folder, storybook: built })).kit).toEqual(kit);
});

test("with --check it says what the kit would be and what it waits for, and writes nothing", async () => {
  const site = await serve();
  writeFileSync(join(folder, "settings.mjs"), `import settings from ${JSON.stringify(here("../../test/skill/other-project/settings.mjs"))};
export default { ...settings, folder: ${JSON.stringify(folder)}, storybook: "${site.address}", out: ${JSON.stringify(join(folder, "kit"))} };
`);
  const ran = async (...args: string[]) => {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [here("../../skills/figma-design-system/scripts/generate.mjs"), ...args], { cwd: folder });
    return [stderr, ...stdout.trimEnd().split("\n")];
  };
  const run = async (...args: string[]) => {
    const [stderr, ...lines] = await ran(...args);
    // Beside what there is to read, since it takes a while.
    expect(stderr).toBe("Measuring 2 parts in 6 looks in a browser.\n");
    return lines;
  };
  const size = `${kit.variables.length} variables, 2 parts in 6 looks`;
  const notes = [expect.stringMatching(/^--card-fluid isn't a variable: /)];
  try {
    expect(await run("settings.mjs", "--check")).toEqual([`Checked, and nothing was written. The kit can be made: ${size}, from ${kit.commit}.`, ...notes]);
    appendFileSync(join(folder, "src", "parts.css"), "/* more to come */\n");
    expect(await run("--check", "settings.mjs")).toEqual([`Checked, and nothing was written. ${size}.`, expect.stringMatching(/^The code has changes that aren't in a commit/), " M src/parts.css", ...notes]);
    expect(existsSync(join(folder, "kit"))).toBe(false);
    // One part by itself, while it is worked on: nothing is said of what the whole waits for.
    const [stderr, ...alone] = await ran("settings.mjs", "--check", "button");
    expect([stderr, alone]).toEqual(["Measuring 1 part in 4 looks in a browser.\n", [`Checked Button alone, and nothing was written. ${kit.variables.length} variables, 1 part in 4 looks.`]]);
    await expect(ran("settings.mjs", "--check", "buton")).rejects.toThrow('There is no part "buton". There are "button" and "card".');
    await expect(ran("settings.mjs", "button")).rejects.toThrow('"button" means nothing here.');
    git("checkout", "-q", "src");
    expect(await run("settings.mjs")).toEqual([`kit: ${size}, from ${kit.commit}.`, ...notes]);
    expect(existsSync(join(folder, "kit", "kit.json"))).toBe(true);
  } finally {
    git("checkout", "-q", "src");
    site.close();
  }
});

test("a copy's look, and an example's, may be written in any order; one the part doesn't have is told with those it has", async () => {
  const site = await serve();
  const [button, card] = settings.parts;
  const holds = (look: (look: Look) => Look) => ({
    parts: [button, { ...card, tree: { ...card.tree, layers: card.tree.layers!.map((l) => (l.name === "body" ? { ...l, layers: l.layers!.map((b) => ({ ...b, look })) } : l)) } }],
  });
  try {
    const { kit: other } = await generate({ ...settings, ...holds(({ Theme }) => ({ Size: "Small", Theme })), folder, storybook: site.address });
    expect(other).toEqual(kit);
    const three = { ...button, looks: { ...button.looks, State: ["Rest", "Hover"] }, states: { Hover: ["hover"] } };
    const { kit: shown } = await generate({ ...settings, parts: [three], examples: [{ key: "small", name: "Small", of: "button", look: { State: "Rest", Size: "Small" } }], folder, storybook: site.address });
    expect(shown.examples.map((e) => lookName(e.tree.look!))).toEqual(["Theme=Light, Size=Small, State=Rest", "Theme=Dark, Size=Small, State=Rest"]);
    expect(await stops(site.address, holds(({ Theme }) => ({ Theme, Size: "Tiny" })))).toContainEqual(expect.stringMatching(/a look it doesn't have \(Theme=Light, Size=Tiny\).*Size=Small.*Size=Large/));
  } finally {
    site.close();
  }
});

test("tokens may be read by a function that waits for something, such as a file", async () => {
  const site = await serve();
  try {
    const { skipped } = kit;
    // As the code has it, 0.8: the kit has Figma's hundredths.
    const variables = kit.variables.map((v) => (v.css === "--quiet" ? { ...v, value: Number(v.value) / 100 } : v));
    const { kit: own } = await generate({ ...settings, tokens: async () => ({ variables, skipped }), folder, storybook: site.address } as unknown as Parameters<typeof generate>[0]);
    expect(own).toEqual(kit);
    // One that gives only the list is told what is missing.
    const list = { ...settings, tokens: async () => variables, folder, storybook: site.address } as unknown as Parameters<typeof generate>[0];
    await expect(generate(list)).rejects.toThrow(/^"tokens" in the settings has to give \{ variables, skipped \}, each a list\.$/);
  } finally {
    site.close();
  }
});

test("a folder of other files stops the kit before anything is measured", async () => {
  await expect(generate({ ...settings, folder, out: join(folder, "src"), storybook: "http://127.0.0.1:1/" })).rejects.toThrow(/other files/);
});

test("a dark theme that changes nothing stops the kit: its dark half would be the light one again", async () => {
  const site = await serve();
  try {
    await expect(generate({ ...settings, dark: { class: "dark" }, folder, storybook: site.address })).rejects.toThrow(/^No colour changes when the dark theme is turned on with class="dark"/);
    const own = () => ({ variables: kit.variables.map((v) => (v.collection === "Colour dark" ? { ...v, value: kit.variables.find((l) => l.collection === "Colour light" && l.name === v.name)!.value } : v)), skipped: [] });
    await expect(generate({ ...settings, tokens: own, folder, storybook: site.address })).rejects.toThrow(/^No colour changes/);
  } finally {
    site.close();
  }
});

test("without its dark theme it is a kit too, the light half of the other, and the plugin draws it", async () => {
  const { dark, ...lit } = settings;
  const light = { ...lit, parts: settings.parts.map((p) => ({ ...p, looks: { ...p.looks, Theme: ["Light"] } })) };
  const site = await serve({ tokens: (css) => css.split(`[${(dark as { attribute: string }).attribute}`)[0] });
  try {
    const { kit: one, pictures } = await generate({ ...light, folder, storybook: site.address });
    expect(one).toEqual(inLight(kit));
    expect([...pictures.keys()]).toEqual([...made.pictures.keys()].filter((p) => p.includes("-light")));
    expect(reportOf(one)[0]).toMatch(/2 parts in 3 looks, in light only/);
    Object.assign(globalThis, { figma: standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] }).figma });
    await draw(one);
    expect(await plan(one)).toEqual([]);
    expect((await check(one)).unexplained).toEqual([]);
  } finally {
    site.close();
  }
});

test("a dark theme whose parts take other tokens is one too, though every token stays as it is", async () => {
  const site = await serve({ tokens: (css) => `${css.split('[data-mode="night"]')[0]} [data-mode="night"] .fern-button { background: var(--teal-300) !important }` });
  try {
    // Its paper stays as it is too, and the dark parts would stand on the light one.
    expect(await stops(site.address, {})).toEqual([expect.stringMatching(/page is the same colour in both themes.*ground: \{ paper: "page", ink: "copy", dark: \{/)]);
    const { kit: other } = await generate({ ...settings, ground: { ...settings.ground, dark: { paper: "copy", ink: "page" } }, folder, storybook: site.address });
    expect(other.ground.dark).toEqual({ paper: "copy", ink: "page" });
    const fill = (theme: string) => other.components[0].variants.find((v) => lookName(v.look) === `Theme=${theme}, Size=Small`)!.tree.fills![0].tie;
    expect([fill("Light"), fill("Dark")]).toEqual(["Colour light/brand", "Colour dark/teal-300"]);
  } finally {
    site.close();
  }
});

test("a light theme with a value of its own that the settings don't give is asked for, by the setting's name", async () => {
  const site = await serve({ tokens: (css) => css.replace("  --brand: var(--teal-600);", '}\n[data-mode="day"] {\n  --brand: var(--teal-600);').replace("  --space-2: 0.5rem;", "}\n:root {\n  --space-2: 0.5rem;") });
  try {
    expect((await stops(site.address, {})).join("\n")).toMatch(/set only in the dark theme.*"dark".*off: "/s);
    expect((await generate({ ...settings, dark: { attribute: "data-mode", on: "night", off: "day" }, folder, storybook: site.address })).kit).toEqual(kit);
  } finally {
    site.close();
  }
});

test("a font called by a name its package made up is asked for before anything is drawn, and drawn in the one a person says it is", async () => {
  const faces = ["regular", "bold"].map((name, n) => `@font-face{font-family:"Nunito Sans Variable";font-weight:${n ? 700 : 400};src:url("/nunito-sans-${name}.woff2")}`).join("");
  const site = await serve({ tokens: (css) => faces + css.replace('"Nunito Sans", system-ui', '"Nunito Sans Variable", system-ui') });
  try {
    expect((await stops(site.address, {})).join("\n")).toMatch(/Nunito Sans Variable.*fonts: \{ "Nunito Sans Variable": "Nunito Sans" \}/);
    const { kit: named } = await generate({ ...settings, fonts: { "Nunito Sans Variable": "Nunito Sans" }, folder, storybook: site.address } as Parameters<typeof generate>[0]);
    Object.assign(globalThis, { figma: standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] }).figma });
    await draw(named);
    expect(await plan(named)).toEqual([]);
    expect(named.components).toEqual(kit.components);
  } finally {
    site.close();
  }
});

test("a theme that stops at a box round the story is told: the part in it would be light in the dark too", async () => {
  const site = await serve({ tokens: (css) => `${css} #storybook-root { --brand: var(--teal-600); --page: var(--stone-0); --copy: var(--stone-950); }` });
  try {
    expect((await stops(site.address, {})).join("\n")).toMatch(/dark theme.*<div id="storybook-root">.*--page/);
  } finally {
    site.close();
  }
});

test("a token that names another is a link, in each theme to its own", () => {
  const value = (key: string) => kit.variables.find((v) => v.key === key)?.value;
  expect(value("Colour light/brand")).toEqual({ link: "Colour light/teal-600" });
  expect(value("Colour dark/brand")).toEqual({ link: "Colour dark/teal-300" });
  expect(value("Size and type/space-4")).toBe(16);
  expect(kit.skipped.map((s) => s.from)).toEqual(["--card-fluid"]);
});

test("a part is tied to the token it names, not to the one behind it", () => {
  const small = look("button", "Theme=Light, Size=Small").tree;
  expect(small.fills).toMatchObject([{ tie: "Colour light/brand" }]);
  expect(look("button", "Theme=Dark, Size=Small").tree.fills).toMatchObject([{ tie: "Colour dark/brand" }]);
  expect(small.fields).toMatchObject({ paddingLeft: { value: 16, tie: "Size and type/space-4" }, cornerRadius: { value: 6, tie: "Size and type/radius-2" } });
  expect(look("button", "Theme=Light, Size=Large").tree.fields.paddingLeft).toMatchObject({ value: 24, tie: "Size and type/space-6" });
});

test("each size has a text style of its own", () => {
  const style = (name: string) => kit.textStyles.find((s) => s.name === name)?.fields;
  expect(style("Button")).toMatchObject({ fontFamily: { value: "Nunito Sans", tie: "Size and type/font-ui" }, fontSize: { value: 14, tie: "Size and type/text-1" } });
  expect(style("Button, large")).toMatchObject({ fontSize: { value: 16, tie: "Size and type/text-2" }, lineHeight: { value: 24, tie: "Size and type/leading-2" } });
});

test("the Card's slot offers the Button and starts with one", () => {
  expect(kit.components[1].props).toContainEqual({ name: "Body", kind: "SLOT", offers: ["button"] });
  expect(inside(look("card", "Theme=Dark").tree, "body").layers).toMatchObject([{ kind: "copy", of: "button", look: { Theme: "Dark", Size: "Small" } }]);
});

test("the plugin draws it, explains it, and has nothing to do the second time", async () => {
  const { figma } = standIn({ fonts: ["Nunito Sans Regular", "Nunito Sans Bold"] });
  Object.assign(globalThis, { figma });
  await draw(kit);
  // The code's 0.8, by a variable Figma reads in hundredths.
  const titles = figma.currentPage.findAll((n: SceneNode) => n.name === "title" && n.parent?.type === "COMPONENT") as TextNode[];
  expect(titles.map((n) => Math.round(n.opacity * 1000) / 1000)).toEqual([0.8, 0.8]);
  expect(await plan(kit)).toEqual([]);
  const { tied, unexplained } = await check(kit);
  expect(unexplained).toEqual([]);
  expect(tied).toBeGreaterThan(50);
});

test("a copy that looks otherwise where it is than in its own example says so", async () => {
  const card = async (css: string, how = {}) => {
    const site = await serve({ tokens: (tokens) => `${tokens} .fern-card .fern-button { ${css} }` });
    try {
      const { kit: other } = await generate({ ...settings, folder, storybook: site.address }, how);
      const { variants } = other.components.find((c) => c.key === "card")!;
      return inside(variants[0].tree, "body").layers![0].note;
    } finally {
      site.close();
    }
  };
  expect(await card("")).toBeUndefined();
  for (const css of ["height: 60px", "background: var(--copy)", "opacity: 0.5", "rotate: 180deg"]) expect(await card(css), css).toMatch(/in its own example/);
  // Of a part looked at alone too, whose copies are of parts that weren't asked for.
  const alone = { check: true, only: ["card"] };
  expect([await card("", alone), await card("height: 60px", alone)]).toEqual([undefined, (await card("height: 60px"))!.replace(/\.$/, ", unless it has one: then name that in its map.")]);
});
