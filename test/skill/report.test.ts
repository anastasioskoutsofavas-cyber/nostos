import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { reportOf, roomFor, write } from "../../skills/figma-design-system/scripts/generate.mjs";
import type { Kit, Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";

const layer = (name: string, more: Partial<Layer> = {}): Layer => ({ name, kind: "frame", fields: {}, ...more });
const kit = (tree: Layer, skipped: Kit["skipped"] = [], chosenFonts: string[] = []) =>
  ({
    commit: "4de22d02d4",
    themes: ["Light", "Dark"],
    chosenFonts,
    variables: [{}, {}],
    skipped,
    components: [{ name: "Card", variants: (["Light", "Dark"] as const).map((Theme) => ({ look: { Theme }, tree })) }],
  }) as unknown as Kit;

test("the report says what couldn't be drawn in any layer, however deep, once for looks that share it", () => {
  const deep = layer("card", {
    note: "It has a picture or a gradient behind it, which isn't drawn.",
    layers: [layer("body", { kind: "slot", layers: [layer("badge", { note: "It has a shadow, which isn't drawn (0 1px 2px)." })] })],
  });
  expect(reportOf(kit(deep))).toEqual([
    "2 variables, 1 part in 2 looks, from 4de22d02d4.",
    "Card: It has a picture or a gradient behind it, which isn't drawn.",
    "Card, badge: It has a shadow, which isn't drawn (0 1px 2px).",
  ]);
});

test("what isn't drawn in some looks alone is said with what those have in common", () => {
  const looks = ["Light", "Dark"].flatMap((Theme) => ["Small", "Large"].flatMap((Size) => ["Rest", "Hover", "Focus"].map((State) => ({ Theme, Size, State }))));
  const noted = (has: (look: Record<string, string>) => boolean) =>
    reportOf({ ...kit(layer("card")), components: [{ key: "button", name: "Button", variants: looks.map((look, i) => ({ look, size: { width: i, height: 36 }, tree: layer("button", { layers: [layer("label", has(look) ? { note: "It has a ring." } : {})] }) })) }] } as unknown as Kit).slice(1);
  expect(noted(() => true)).toEqual(["Button, label: It has a ring."]);
  expect(noted(({ State }) => State === "Focus")).toEqual(["Button, label (State=Focus): It has a ring."]);
  expect(noted(({ State, Theme }) => State !== "Rest" && Theme === "Dark")).toEqual(["Button, label (Theme=Dark, State=Hover or Focus): It has a ring."]);
  expect(noted(({ State, Size }) => State === "Focus" || Size === "Large")).toEqual(["Button, label (8 of its 12 looks): It has a ring."]);
});

test("a kit of one theme says so: a dark one that was missed is seen here", () => {
  expect(reportOf({ ...kit(layer("card")), themes: ["Light"] })[0]).toBe("2 variables, 1 part in 2 looks, in light only, from 4de22d02d4.");
});

test("a note in a copy's slot is said too, and each token that isn't a variable, with its reason", () => {
  const copy = layer("frame", { layers: [layer("bar", { kind: "copy", of: "bar", slots: { Body: [layer("tag", { note: "Its line isn't solid; it is drawn solid." })] } })] });
  expect(reportOf(kit(copy, [{ from: "--fluid", css: "--fluid", reason: "Figma can't work out calc(100% - 2rem)." }]))).toEqual([
    "2 variables, 1 part in 2 looks, from 4de22d02d4.",
    "--fluid isn't a variable: Figma can't work out calc(100% - 2rem).",
    "Card, tag: Its line isn't solid; it is drawn solid.",
  ]);
});

test("a token with no CSS name is called by its place in the project's tokens", () => {
  const nameless = { from: "layout.gutters.0.from", css: null, reason: "The width itself is in the names." };
  expect(reportOf(kit(layer("card"), [nameless]))).toContain("layout.gutters.0.from isn't a variable: The width itself is in the names.");
});

test("of many tokens that are alike the first are said, and how many more there are", () => {
  const skip = (css: string, reason: string) => ({ from: css, css, reason });
  const text = (n: number) => `${n}00 .${n}rem/1.5 "Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, "Helvetica Neue", sans-serif`;
  const texts = [1, 2, 3, 4, 5, 6].map((n) => skip(`--text-${n}`, `Figma can't work out ${text(n)}.`));
  const night = ["--a", "--b", "--c", "--d"].map((css) => skip(css, "It is set only in the dark theme, so the light one would have nothing."));
  expect(reportOf(kit(layer("card"), [texts[0], ...night, ...texts.slice(1), skip("--shade", "Figma can't work out 0 1px 2px #000000.")]))).toEqual([
    "2 variables, 1 part in 2 looks, from 4de22d02d4.",
    ...[1, 2, 3].map((n) => `--text-${n} isn't a variable: Figma can't work out ${text(n).slice(0, 80)}…`),
    '3 more like these aren\'t variables. The kit has each, with its reason, under "skipped".',
    ...night.map(({ css }) => `${css} isn't a variable: It is set only in the dark theme, so the light one would have nothing.`),
    "--shade isn't a variable: Figma can't work out 0 1px 2px #000000.",
  ]);
});

test("the fonts a person chose are said, since the code names others", () => {
  expect(reportOf(kit(layer("card"), [], ["Inter", "Roboto Mono"]))).toEqual([
    "2 variables, 1 part in 2 looks, from 4de22d02d4.",
    "Drawn in Inter and Roboto Mono, chosen in place of fonts that come with a computer.",
  ]);
});

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), "kit-"))));
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** A kit with these pictures, each holding its own name. */
const made = (...names: string[]) => ({
  kit: { format: 1, components: [{ variants: names.map((n) => ({ picture: `pictures/${n}.png` })) }] } as unknown as Kit,
  pictures: new Map(names.map((n) => [`pictures/${n}.png`, Buffer.from(n)])),
});
const files = (at: string) => (readdirSync(at, { recursive: true }) as string[]).sort();

test("a kit takes the place of the last one, and its old pictures go", () => {
  const out = join(folder, "new", "kit");
  write(out, made("a", "b"));
  write(out, made("b", "c"));
  expect(files(out)).toEqual(["kit.json", "pictures", "pictures/b.png", "pictures/c.png"]);
  expect(files(join(folder, "new")).filter((f) => !f.startsWith("kit"))).toEqual([]);
  expect(JSON.parse(readFileSync(join(out, "kit.json"), "utf8")).components[0].variants).toHaveLength(2);
});

test("a look the code left as it was keeps its size, though another computer sets its letters a little narrower", () => {
  const button = (width: number, words = "Save", height = 36) => ({ look: { Theme: "Light", State: "Rest" }, size: { width, height }, picture: "pictures/a.png", tree: layer("button", { layers: [layer("label", { kind: "text", words })] }) });
  const sizes = (...looks: object[]) => {
    write(folder, { ...made("a"), kit: { format: 1, components: [{ key: "button", variants: looks }] } as unknown as Kit });
    return JSON.parse(readFileSync(join(folder, "kit.json"), "utf8")).components[0].variants.map((v: { size: object }) => v.size);
  };
  expect(sizes(button(66.96875))).toEqual([{ width: 66.96875, height: 36 }]);
  expect(sizes(button(66.9609375))).toEqual([{ width: 66.96875, height: 36 }]);
  // Whatever the code changed is written: another word, or a whole pixel.
  expect(sizes(button(66.9609375, "Sent"))).toEqual([{ width: 66.9609375, height: 36 }]);
  expect(sizes(button(67.9609375, "Sent"))).toEqual([{ width: 67.9609375, height: 36 }]);
  expect(sizes(button(67.953125, "Sent", 37))).toEqual([{ width: 67.953125, height: 37 }]);
  // One that is new has nothing to keep.
  expect(sizes(button(67.9609375, "Sent", 37), { ...button(66.5), look: { Theme: "Light", State: "Hover" } })).toEqual([{ width: 67.953125, height: 37 }, { width: 66.5, height: 36 }]);
});

test("a folder with other work in it is refused, by name, and nothing in it is touched", () => {
  mkdirSync(join(folder, "pictures"));
  writeFileSync(join(folder, "pictures", "holiday.png"), "mine");
  writeFileSync(join(folder, "notes.md"), "mine");
  expect(() => roomFor(folder)).toThrow(/other files.*notes\.md.*"out"/);
  expect(() => write(folder, made("a"))).toThrow(/other files/);
  expect(files(folder)).toEqual(["notes.md", "pictures", "pictures/holiday.png"]);
  writeFileSync(join(folder, "kit.json"), '{"name":"another kind of kit"}');
  expect(() => roomFor(folder)).toThrow(/other files/);
});

// Two branches, each with a kit: git leaves its marks in the file, and a hand that takes them out can take too much.
test("a kit that a merge left damaged says so, with the way on, and not that the folder is another's", () => {
  write(folder, made("a"));
  const whole = readFileSync(join(folder, "kit.json"), "utf8");
  for (const torn of [`<<<<<<< HEAD\n${whole}=======\n${whole}>>>>>>> card\n`, whole.slice(0, 40), JSON.stringify({ ...JSON.parse(whole), components: undefined })]) {
    writeFileSync(join(folder, "kit.json"), torn);
    expect(() => roomFor(folder)).toThrow(/kit\.json.* is damaged.*git.*delete it.*make the kit again.*Nothing was written/s);
    expect(() => write(folder, made("b"))).toThrow(/is damaged/);
    expect(readFileSync(join(folder, "kit.json"), "utf8")).toBe(torn);
  }
});

test("what a person put beside a kit, or among its pictures, stays", () => {
  write(folder, made("a"));
  writeFileSync(join(folder, "pictures", "holiday.png"), "mine");
  writeFileSync(join(folder, "notes.md"), "mine");
  write(folder, made("b"));
  expect(files(folder)).toEqual(["kit.json", "notes.md", "pictures", "pictures/b.png", "pictures/holiday.png"]);
});

test("a kit that names a file outside its folder can't have it deleted", () => {
  write(join(folder, "kit"), made("a"));
  writeFileSync(join(folder, "mine.png"), "mine");
  const old = JSON.parse(readFileSync(join(folder, "kit", "kit.json"), "utf8"));
  old.components[0].variants[0].picture = "pictures/../../mine.png";
  writeFileSync(join(folder, "kit", "kit.json"), JSON.stringify(old));
  write(join(folder, "kit"), made("b"));
  expect(readFileSync(join(folder, "mine.png"), "utf8")).toBe("mine");
});

test("an empty folder is used, whatever the computer keeps in it for itself", () => {
  writeFileSync(join(folder, ".DS_Store"), "");
  expect(() => roomFor(folder)).not.toThrow();
  write(folder, made("a"));
  expect(files(folder)).toContain("kit.json");
});

test("a folder the kit can't be written in is refused before anything is measured, though it isn't there yet", () => {
  chmodSync(folder, 0o500);
  expect(() => write(join(folder, "figma", "kit"), made("a"))).toThrow();
  expect(() => roomFor(join(folder, "figma", "kit"))).toThrow(/can't be written.*"out"/s);
});

test("looks of a part that came out the same are said: one of them may never have been set up", () => {
  const looks = (["Light", "Dark"] as const).flatMap((Theme) => ["Rest", "Hover", "Focus"].map((State) => ({ look: { Theme, State }, size: { width: 60, height: 36 }, tree: layer("button", State === "Focus" ? { note: "It has a ring." } : {}) })));
  const two = { ...kit(layer("card")), components: [{ name: "Button", variants: looks }] } as unknown as Kit;
  const said = (kit: Kit, maps?: Parameters<typeof reportOf>[1]) => reportOf(kit, maps).filter((l) => /came out the same/.test(l));
  const WHY = 'If they shouldn\'t, look at its "story", "args" and "states": a state that a script marks with an attribute is named there as its CSS has it, such as "[data-hovered]". If they should, add this to its map: ';
  // One that has something that isn't drawn was set up, and its note says so.
  expect(said(two)).toEqual([`Button: State=Rest and State=Hover came out the same. ${WHY}same: [{ State: "Hover" }].`]);
  // A map can say that one of them has nothing of its own to show. The others are still told apart.
  const map = (same: object[]) => [{ key: "button", same }] as unknown as Parameters<typeof reportOf>[1];
  for (const c of two.components) c.key = "button";
  expect(said(two, map([{ State: "Hover" }]))).toEqual([]);
  expect(said(two, map([{ State: "Focus" }]))).toEqual([`Button: State=Rest and State=Hover came out the same. ${WHY}same: [{ State: "Hover" }].`]);
  // In one theme alone, and several of a part, each with those it is the same as.
  const sized = (Theme: string, Size: string, State: string, width: number) => ({ look: { Theme, Size, State }, size: { width, height: 36 }, tree: layer("button") });
  const some = [sized("Light", "S", "Rest", 40), sized("Light", "S", "Hover", 40), sized("Light", "L", "Rest", 60), sized("Light", "L", "Hover", 60)];
  const of = (variants: object[]) => ({ ...two, components: [{ key: "button", name: "Button", variants }] }) as unknown as Kit;
  expect(said(of([...some, ...["S", "L"].flatMap((Size, i) => ["Rest", "Hover"].map((State, n) => sized("Dark", Size, State, 40 + 20 * i + n)))]))).toEqual([
    `Button: Size=S, State=Rest and Size=S, State=Hover; Size=L, State=Rest and Size=L, State=Hover came out the same in light. ${WHY}same: [{ Size: "S", State: "Hover" }, { Size: "L", State: "Hover" }].`,
  ]);
});
