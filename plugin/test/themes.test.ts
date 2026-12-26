// A design system with one theme, and one that gets a second or drops it: the looks that stay are the ones they were.
import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { inLight } from "../../test/skill/small-kit.ts";
import { check } from "../src/check.ts";
import { compareSizes } from "../src/compare.ts";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { standIn } from "./figma.ts";

vi.setConfig({ testTimeout: 120_000 }); // only for what hangs: a slow computer needs its time

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const both: Kit = JSON.parse(readFileSync(new URL("./example/kit.json", import.meta.url), "utf8"));
const light = inLight(both);
const page = () => figma.currentPage as Any;
const drawn = (key: string): Any => page().findOne((n: Any) => keyOf(n) === key);
const said = async (kit: Kit) => (await plan(kit)).map((c) => `${c.what}: ${c.says}`);
/** Where a thing is and how big. */
const box = (n: Any) => [n.x, n.y, n.width, n.height].map((v) => Math.round(v * 10) / 10);
/** All that is on the page but the groups of tokens, which keep the places they have: what it is, where it is and how big. */
const everything = () => page().findAll((n: Any) => !/^(foundations\/[^/]+|section\/Foundations)$/.test(keyOf(n))).map((n: Any) => `${keyOf(n).replace(/\d+:\d+/g, "a slot")} ${n.type} at ${box(n)}`).sort();
/** The same, but for where the parts stand in their section: one that is smaller than it was leaves the next where it is. */
const shapes = () => page().findAll((n: Any) => n.type !== "SECTION").map((n: Any) => `${keyOf(n).replace(/\d+:\d+/g, "a slot")} ${n.type} at ${n.parent.type === "SECTION" ? box(n).slice(2) : box(n)}`).sort();
const onGround = (kit: Kit) => kit.components.map((c) => [c.key, kit.themes.map((t) => box(drawn(`${c.key}/ground/${t}`))), box(drawn(c.key))]);
/** What lies over something else of what is beside it. */
const over = (all: Any[]) => all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.x + 0.01 < b.x + b.width && b.x + 0.01 < a.x + a.width && a.y + 0.01 < b.y + b.height && b.y + 0.01 < a.y + a.height).map((b) => `${a.name} over ${b.name}`));
const open = () => {
  const file = standIn();
  (globalThis as Any).figma = file.figma;
  return file;
};

beforeEach(() => void open());

test("a kit with a light theme alone is drawn: one ground, one swatch and one row of looks, and nothing is left to do", async () => {
  await draw(light);
  expect(await plan(light)).toEqual([]);
  expect((await check(light)).unexplained).toEqual([]);
  expect((await compareSizes(light)).filter((c) => !c.ok)).toEqual([]);
  expect((await figma.variables.getLocalVariableCollectionsAsync()).map((c) => c.name)).toEqual(["Colour light", "Size and type"]);
  expect(page().findAll((n: Any) => /dark/i.test(keyOf(n)))).toEqual([]);
  for (const [key, [ground], set] of onGround(light)) expect(ground, String(key)).toEqual(set);
  const value = drawn("foundations/row/Colour light|color|ink/value");
  expect(value.characters).toBe(light.variables.find((v) => v.key === "Colour light/color/ink")!.code);
  expect(drawn("foundations/row/Colour light|color|ink/sample").children).toHaveLength(1);
});

test("a dark theme that comes later is added: the light looks and what copies hold stay, and the page is as in a new file", async () => {
  const file = open();
  await draw(light);
  const looks = () => new Map(page().findAll((n: Any) => n.type === "COMPONENT" && n.name.includes("Theme=Light")).map((n: Any) => [keyOf(n), n.id]));
  const before = looks();
  file.again();
  const changes = await draw(both);
  expect(changes.filter((c) => c.what === "gone" || c.what === "by hand")).toEqual([]);
  expect(looks()).toEqual(before);
  file.again();
  expect(await plan(both)).toEqual([]);
  expect((await check(both)).unexplained).toEqual([]);
  expect(over(drawn("section/Foundations").children)).toEqual([]);
  const now = everything();
  open();
  await draw(both);
  expect(now).toEqual(everything());
});

test("a theme the code dropped is said, with its colours, looks and grounds, and stays until someone deletes it", async () => {
  const file = open();
  await draw(both);
  file.again();
  const planned = await said(light);
  const [set] = both.components;
  expect(planned).toEqual(expect.arrayContaining([
    "gone: color/ink in Colour dark is no longer in the code. It stays until you delete it",
    `gone: ${set.name}, ${Object.entries(set.variants.find((v) => v.look.Theme === "Dark")!.look).map((p) => p.join("=")).join(", ")} is no longer in the code. It stays until you delete it`,
    `gone: ${set.name}, dark ground is no longer in the code. It stays until you delete it`,
    "gone: Examples: the dark ground is no longer in the code. It stays until you delete it",
  ]));
  expect(planned.filter((s) => /^(make|by hand)/.test(s))).toEqual([]);
  const things = () => page().findAll((n: Any) => /Theme=|\/ground\/|^example/.test(keyOf(n)) && ["COMPONENT", "RECTANGLE", "FRAME", "INSTANCE"].includes(n.type) && !n.parent.type.match(/INSTANCE|SLOT|^COMPONENT$/)).map((n: Any) => `${keyOf(n)} ${box(n)}`);
  const before = things();
  await draw(light);
  expect(things()).toEqual(before);
  file.again();
  const after = await said(light);
  expect(after.filter((s) => !s.startsWith("gone: "))).toEqual([]);
  // A dark swatch keeps its room beside the light one, and gives it up once someone has deleted it.
  const cell = drawn("foundations/row/Colour light|color|ink/sample");
  expect([cell.width, cell.children.map(box)]).toEqual([104, [[0, 0, 52, 32], [52, 0, 52, 32]]]);
  cell.children[1].remove();
  expect((await said(light)).filter((s) => !s.startsWith("gone: "))).toEqual(["change: Foundations: Color, colours, color/ink, sample: width goes from 104 to 52"]);
});

test("once someone has deleted all that is left of a theme, the page is as if it had never been there", async () => {
  const file = open();
  await draw(both);
  await draw(light);
  const dark = (n: Any) => /Theme=Dark(, [^/]*)?$|\/ground\/Dark$|^example\/[^/]+\/dark$|\/sample\/dark$/.test(keyOf(n));
  for (const n of page().findAll((n: Any) => dark(n) && !["INSTANCE", "SLOT", "COMPONENT"].includes(n.parent.type))) n.remove();
  for (const v of await figma.variables.getLocalVariablesAsync()) if (keyOf(v).startsWith("Colour dark/")) v.remove();
  file.again();
  const left = await said(light);
  expect(left.filter((s) => !/^change: Foundations: .*, sample: width goes from 104 to 52$/.test(s))).toEqual([]);
  await draw(light);
  file.again();
  expect(await plan(light)).toEqual([]);
  expect(over(drawn("section/Foundations").children)).toEqual([]);
  for (const [key, [ground], set] of onGround(light)) expect(ground, String(key)).toEqual(set);
  const now = shapes();
  open();
  await draw(light);
  expect(now).toEqual(shapes());
});
