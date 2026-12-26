// A copy whose slot the code leaves empty: a button without its icon. Figma keeps the room of what was in it, so the slot
// is hidden there, as a person would hide it.
import { beforeEach, expect, test } from "vitest";
import type { Kit, Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { check } from "../src/check.ts";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { yoursOf } from "../src/yours.ts";
import { standIn } from "./figma.ts";
import { box, plain, withIn, words } from "./small.ts";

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

/** The Label with a slot before its words that starts with an icon, 16 wide, and in the Card a copy of it that has `held` there. */
const holding = (held?: Layer[], hidden = false) => withIn([{ name: "start", kind: "slot", prop: "Start", fields: {}, layers: [box("icon", 16)], ...(hidden && { hidden }) }, words], (k) => {
  const [label, card] = k.components;
  label.props.push({ name: "Start", kind: "SLOT", offers: [] });
  for (const { tree } of label.variants) tree.fields.itemSpacing = plain(4);
  if (held) for (const { tree } of card.variants) tree.layers![0].slots = { Start: held };
});
const COPY = "card/Theme=Light/label";
const slotOf = (copy: Any): Any => copy.findOne((n: Any) => n.type === "SLOT");

beforeEach(() => {
  file = standIn({ fonts: ["Inter Regular"] });
  (globalThis as Any).figma = file.figma;
});

test("a copy the code gives nothing for a slot has no room for it", async () => {
  await draw(holding([]));
  const [part, copy] = [one("label/Theme=Light"), one(COPY)];
  expect([part.width - copy.width, slotOf(copy).visible, slotOf(part).visible]).toEqual([20, false, true]);
  expect(await planned(holding([]))).toEqual([]);
  file.again();
  expect((await check(holding([]))).unexplained).toEqual([]);
  file.again();
  expect(await yoursOf(holding([]))).toMatchObject({ changes: [], stays: [] });
});

test("a copy that fills a slot its part hides shows it", async () => {
  await draw(holding([box("mine", 10)], true));
  const [part, copy] = [one("label/Theme=Light"), one(COPY)];
  expect([copy.width - part.width, slotOf(copy).visible, slotOf(part).visible]).toEqual([14, true, false]);
  expect(await planned(holding([box("mine", 10)], true))).toEqual([]);
});

test("it follows the code from one to the other, and to what the part has", async () => {
  const [none, filled, parts] = [holding([]), holding([box("mine", 10)]), holding()];
  await draw(filled);
  const width = one("label/Theme=Light").width;
  const seen = () => [one(COPY).width - width, slotOf(one(COPY)).visible];
  expect(seen()).toEqual([-6, true]);
  expect(await planned(none)).toEqual(["Light", "Dark"].flatMap((t) => [
    `change: Card, Theme=${t}, label: visibility of Start goes from shown to hidden`,
    `change: Card, Theme=${t}, label, mine is no longer in the code, so it is hidden`,
  ]));
  await drawnAgain(none);
  expect(seen()).toEqual([-20, false]);
  await drawnAgain(filled);
  expect(seen()).toEqual([-6, true]);
  expect(await planned(filled)).toEqual([]);
  await drawnAgain(none);
  await drawnAgain(parts);
  expect(slotOf(one(COPY)).visible).toBe(true);
  expect((await planned(parts)).filter((l) => !l.startsWith("gone"))).toEqual([]);
});

test("one with nothing that shows in this look is hidden too", async () => {
  await draw(holding([{ ...box("mine", 10), hidden: true }]));
  expect([one("label/Theme=Light").width - one(COPY).width, slotOf(one(COPY)).visible]).toEqual([20, false]);
  expect(await planned(holding([{ ...box("mine", 10), hidden: true }]))).toEqual([]);
});

test("putting the code's values back leaves the slot hidden, and the copy follows its part again", async () => {
  await draw(holding([]));
  one(COPY).paddingLeft = 30;
  const said = "Card, Theme=Light, label: left padding was changed by hand";
  expect((await planned(holding([]), true)).map((l) => l.slice(0, said.length + 9))).toEqual([`by hand: ${said}`]);
  await drawnAgain(holding([]), true);
  const [part, copy] = [one("label/Theme=Light"), one(COPY)];
  expect([part.width - copy.width, slotOf(copy).visible, copy.paddingLeft]).toEqual([20, false, part.paddingLeft]);
  part.paddingLeft = 7;
  expect(copy.paddingLeft).toBe(7);
});

test("a slot someone hides where the code leaves it to the part isn't shown again without a word", async () => {
  await draw(holding());
  slotOf(one(COPY)).visible = false;
  one(COPY).paddingLeft = 30;
  await drawnAgain(holding(), true);
  expect([slotOf(one(COPY)).visible, one(COPY).paddingLeft]).toEqual([false, one("label/Theme=Light").paddingLeft]);
});

test("a slot someone hides in a part is hidden in its copies too, and is said of the part alone", async () => {
  const filled = holding([box("mine", 10)]);
  await draw(filled);
  const [part, copy] = [one("label/Theme=Light"), one(COPY)];
  slotOf(part).visible = false;
  expect(slotOf(copy).visible).toBe(false);
  expect(await planned(filled)).toEqual([expect.stringMatching(/^yours: Label, Theme=Light, start: visibility was changed by hand/)]);
  await drawnAgain(filled);
  expect([slotOf(part).visible, slotOf(copy).visible]).toEqual([false, false]);
  await drawnAgain(filled, true);
  expect([slotOf(part).visible, slotOf(copy).visible, await planned(filled)]).toEqual([true, true, []]);
  // Hidden by the code itself, it shows in a copy that has something for it.
  await drawnAgain(holding([box("mine", 10)], true));
  expect([slotOf(part).visible, slotOf(copy).visible, await planned(holding([box("mine", 10)], true))]).toEqual([false, true, []]);
});

test("one that someone shows stays shown, until the code's values are put back", async () => {
  await draw(holding([]));
  slotOf(one(COPY)).visible = true;
  expect(await planned(holding([]))).toEqual(["yours: Card, Theme=Light, label: visibility of Start was changed by hand from hidden to shown"]);
  await drawnAgain(holding([]));
  expect(slotOf(one(COPY)).visible).toBe(true);
  file.again();
  expect(await yoursOf(holding([]))).toMatchObject({ changes: [{ keys: [COPY], field: "visibility of Start", was: "hidden", now: "shown" }], stays: [] });
  await drawnAgain(holding([]), true);
  expect(slotOf(one(COPY)).visible).toBe(false);
  expect(await planned(holding([]))).toEqual([]);
});
