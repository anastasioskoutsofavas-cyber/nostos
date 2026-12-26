// Layers that a look has in the file and no longer in the code: they are hidden, so that the look is as the code has it,
// and stay in the file. What a person made of them is told apart.
import { beforeEach, expect, test } from "vitest";
import type { Kit, Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { check } from "../src/check.ts";
import { compareSizes } from "../src/compare.ts";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { yoursOf } from "../src/yours.ts";
import { standIn } from "./figma.ts";
import { box, plain, red, withIn, words } from "./small.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let file: ReturnType<typeof standIn>;
const one = (key: string): Any => (figma.currentPage as Any).findOne((n: Any) => keyOf(n) === key);
const planned = async (k: Kit, back = false) => {
  file.again();
  return (await plan(k, { back })).map((c) => `${c.what}: ${c.says}`);
};
const drawnAgain = async (k: Kit, back = false) => {
  file.again();
  await draw(k, { back });
};
const LIGHT = "label/Theme=Light";
/** What a plan says of both looks of the Label. */
const both = (what: string, says: string) => ["Light", "Dark"].map((t) => `${what}: Label, Theme=${t}, ${says}`);
const frame = (name: string, layers: Layer[]): Layer => ({ name, kind: "frame", fields: {}, layers });

const without = withIn([words]);
const withBar = withIn([words, box("bar", 30)]);

beforeEach(() => {
  file = standIn({ fonts: ["Inter Regular"] });
  (globalThis as Any).figma = file.figma;
});

test("a layer the code no longer has is hidden and takes no room, and the plan says so once", async () => {
  await draw(without);
  const width = one(LIGHT).width;
  file = standIn({ fonts: ["Inter Regular"] });
  (globalThis as Any).figma = file.figma;
  await draw(withBar);
  const bar = one(`${LIGHT}/bar`);
  expect(one(LIGHT).width).toBeGreaterThan(width);

  expect(await planned(without)).toEqual(both("change", "bar is no longer in the code, so it is hidden"));
  expect(bar.visible).toBe(true);
  await drawnAgain(without);
  expect([bar.removed, bar.visible, one(LIGHT).width]).toEqual([false, false, width]);
  expect((await compareSizes(without)).filter((l) => l.part === "Label").map((l) => l.figma!.width)).toEqual([width, width]);

  // From then on there is nothing to do, and it is still told what is left over.
  expect(await planned(without)).toEqual(both("gone", "bar is no longer in the code. It stays hidden until you delete it"));
  const { plain: explained, unexplained } = await check(without);
  expect(unexplained).toEqual([]);
  expect(explained).toContainEqual({ layer: "Label, Theme=Light, bar", field: "layer", value: "hidden", reason: "no longer there" });
  expect(await yoursOf(without)).toMatchObject({ changes: [], stays: [] });
  bar.remove();
  expect(await planned(without)).toEqual(both("gone", "bar is no longer in the code. It stays hidden until you delete it").slice(1));
});

test("when the code has it again it is the same layer, shown, and nobody's change", async () => {
  await draw(withBar);
  const bar = one(`${LIGHT}/bar`);
  await drawnAgain(without);
  expect(await planned(withBar)).toEqual(both("change", "bar: visibility goes from hidden to shown"));
  await drawnAgain(withBar);
  expect([one(`${LIGHT}/bar`).id, bar.visible]).toEqual([bar.id, true]);
  expect(await planned(withBar)).toEqual([]);
});

test("one that someone shows again stays as they have it, until the code's values are put back", async () => {
  await draw(withBar);
  const bar = one(`${LIGHT}/bar`);
  await drawnAgain(without);
  bar.visible = true;
  const [, dark] = both("gone", "bar is no longer in the code. It stays hidden until you delete it");
  expect(await planned(without)).toEqual(["gone: Label, Theme=Light, bar is no longer in the code. It stays until you delete it", dark]);
  // However often it is drawn.
  for (let n = 0; n < 3; n++) await drawnAgain(without);
  expect(bar.visible).toBe(true);
  expect((await check(without)).unexplained).toEqual([{ layer: "Label, Theme=Light, bar", field: "layer", value: "there", reason: "the code no longer has it" }]);
  expect(await planned(without, true)).toEqual(["change: Label, Theme=Light, bar is no longer in the code, so it is hidden", dark]);
  await drawnAgain(without, true);
  expect(bar.visible).toBe(false);
});

test("one that holds something a person put there stays as it is", async () => {
  const [inner, next] = [withIn([words, frame("row", [box("dot")])]), withIn([words])];
  await draw(inner);
  const row = one(`${LIGHT}/row`);
  const mine = figma.createRectangle();
  row.appendChild(mine);
  expect(await planned(next)).toEqual(["gone: Label, Theme=Light, row is no longer in the code. It holds something of yours, so it stays as it is", "change: Label, Theme=Dark, row is no longer in the code, so it is hidden"]);
  for (let n = 0; n < 3; n++) await drawnAgain(next);
  expect([row.visible, mine.removed, one("label/Theme=Dark/row").visible]).toEqual([true, false, false]);
  expect(await planned(next)).toEqual(["gone: Label, Theme=Light, row is no longer in the code. It holds something of yours, so it stays as it is", "gone: Label, Theme=Dark, row is no longer in the code. It stays hidden until you delete it"]);
});

test("so does one they showed where its look had it hidden", async () => {
  const kit = withIn([words, box("bar", 30)], (k) => void (k.components[0].variants[0].tree.layers![1].hidden = true));
  await draw(kit);
  const bar = one(`${LIGHT}/bar`);
  bar.visible = true;
  for (let n = 0; n < 3; n++) await drawnAgain(without);
  expect(bar.visible).toBe(true);
  expect((await planned(without)).filter((l) => !l.startsWith("gone"))).toEqual([]);
  // Until the code's values are put back.
  await drawnAgain(without, true);
  expect(bar.visible).toBe(false);
  expect((await planned(without)).filter((l) => !l.startsWith("gone"))).toEqual([]);
});

test("what someone hid themselves, and what the look had hidden, is only said", async () => {
  const kit = withIn([words, box("bar", 30)], (k) => void (k.components[0].variants[1].tree.layers![1].hidden = true));
  await draw(kit);
  one(`${LIGHT}/bar`).visible = false;
  expect(await planned(without)).toEqual(both("gone", "bar is no longer in the code. It stays hidden until you delete it"));
  await drawnAgain(without);
  await drawnAgain(withBar);
  expect(["Light", "Dark"].map((t) => one(`label/Theme=${t}/bar`).visible)).toEqual([true, true]);
});

test("what an example no longer holds is hidden there, and shown when it holds it again", async () => {
  const copy = (name: string): Layer => ({ name, kind: "copy", fields: {}, of: "label", look: { Theme: "Light" }, set: { Words: name } });
  const holding = (...names: string[]) => withIn([words], (k) => void (k.examples = [{ key: "example/card", name: "A card", theme: "Light", tree: { name: "card", kind: "copy", fields: {}, of: "card", look: { Theme: "Light" }, slots: { Content: names.map(copy) } } }]));
  const seen = () => one("example/card").findAll((n: Any) => /^example\/card\/[^/]+\/[^/]+$/.test(keyOf(n))).map((n: Any) => `${n.name} ${n.visible ? "shown" : "hidden"}`);
  await draw(holding("One", "Two"));
  expect(await planned(holding("One"))).toEqual(["change: The example A card, light, Two is no longer in the code, so it is hidden"]);
  await drawnAgain(holding("One"));
  expect(seen()).toEqual(["One shown", "Two hidden"]);
  expect(await planned(holding("One"))).toEqual(["gone: The example A card, light, Two is no longer in the code. It stays hidden until you delete it"]);
  await drawnAgain(holding("One", "Two"));
  expect(seen()).toEqual(["One shown", "Two shown"]);
  expect(await planned(holding("One", "Two"))).toEqual([]);
});

test("a part that was a box and is a drawing now hides what it held", async () => {
  const path = '<svg viewBox="0 0 8 8" xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path d="M0 0h8v8z"/></svg>';
  const drawing = withIn([], (k) => {
    const [label, card] = k.components;
    label.props = [];
    for (const v of label.variants) v.tree = { name: "label", kind: "shape", path, fields: { width: plain(8), height: plain(8) }, fills: [red] };
    for (const { tree } of card.variants) delete tree.layers![0].set;
    for (const { tree } of k.examples) delete tree.set;
  });
  await draw(withBar);
  expect((await planned(drawing)).filter((l) => l.includes("bar"))).toEqual(both("change", "bar is no longer in the code, so it is hidden"));
  await drawnAgain(drawing);
  expect([one(LIGHT).width, one(`${LIGHT}/bar`).visible, one(`${LIGHT}/words`).visible]).toEqual([8, false, false]);
  expect((await planned(drawing)).filter((l) => !l.startsWith("gone"))).toEqual([]);
});

test.each(["stopAfter", "refuseAfter"] as const)("a Draw stopped anywhere leaves none that is taken for someone's (%s)", { timeout: 60_000 }, async (stop) => {
  for (let after = 1; ; after++) {
    file = standIn({ fonts: ["Inter Regular"] });
    (globalThis as Any).figma = file.figma;
    await draw(withBar);
    file.again();
    file[stop](after);
    const stopped = await draw(without).then(() => false, () => true);
    file[stop](Infinity);
    await drawnAgain(without);
    expect([after, ["Light", "Dark"].map((t) => one(`label/Theme=${t}/bar`).visible)]).toEqual([after, [false, false]]);
    expect([after, await planned(without)]).toEqual([after, both("gone", "bar is no longer in the code. It stays hidden until you delete it")]);
    if (!stopped) break;
  }
});
