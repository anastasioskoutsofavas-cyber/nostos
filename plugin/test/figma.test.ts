// The stand-in against Figma itself: each of these was asked of Figma's desktop app on 24 or 25 December 2026, and this is
// what it answered. The other tests are only as good as the stand-in, so a difference is put right here first.
import { beforeEach, describe, expect, test } from "vitest";
import { standIn } from "./figma.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
beforeEach(() => void Object.assign(globalThis, { figma: standIn({ fonts: ["Inter Regular"] }).figma }));

const make = (type: "Frame" | "Component" | "Rectangle" | "Text"): Any => (figma as Any)[`create${type}`]();
const box = (n: Any) => [n.x, n.y, n.width, n.height];
/** A row or a column that is as big as what it holds. */
const row = (n: Any, mode = "HORIZONTAL", padding = 0) => {
  n.layoutMode = mode;
  n.layoutSizingHorizontal = n.layoutSizingVertical = "HUG";
  for (const side of ["Left", "Right", "Top", "Bottom"]) n[`padding${side}`] = padding;
  return n;
};
const block = (parent: Any, width: number, height: number) => {
  const n = make("Rectangle");
  n.resize(width, height);
  parent.appendChild(n);
  return n;
};
/** A part with words that a property sets: a copy of it can say something else. */
const worded = async (n: Any, words: string) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const text = make("Text");
  text.characters = words;
  n.appendChild(text);
  const prop = n.addComponentProperty("Words", "TEXT", words);
  text.componentPropertyReferences = { characters: prop };
  return { text, says: (copy: Any, other: string) => copy.setProperties({ [prop]: other }) };
};

test("what each new thing starts with", () => {
  const part = row(make("Component"));
  const slot = part.createSlot();
  const set = figma.combineAsVariants([make("Component"), make("Component")], figma.currentPage) as Any;
  const [white, grey, black] = [1, 217 / 255, 0].map((v) => ({ r: Math.fround(v), g: Math.fround(v), b: Math.fround(v) }));
  const says = (n: Any) => [n.fills.map((p: Any) => [p.color, p.visible]), n.clipsContent, n.strokeAlign, n.strokesIncludedInLayout, n.cornerRadius];
  expect(says(make("Frame"))).toEqual([[[white, true]], true, "INSIDE", false, 0]);
  expect(says(make("Component"))).toEqual([[[white, false]], false, "INSIDE", false, 0]);
  expect(says(slot)).toEqual([[[white, true]], true, "INSIDE", false, 0]);
  expect(says(set)).toEqual([[], true, "INSIDE", false, 5]);
  expect(make("Rectangle").fills).toMatchObject([{ color: grey, visible: true }]);
  expect([make("Text").fills[0].color, make("Text").strokeAlign]).toEqual([black, "OUTSIDE"]);
  expect([slot.width, slot.height, slot.layoutMode, slot.layoutSizingHorizontal, slot.layoutSizingVertical]).toEqual([100, 100, "NONE", "FIXED", "FIXED"]);
});

test.each<[string, boolean, number[], number[]]>([
  ["INSIDE", true, [70, 45], [0, 0, 70, 45]],
  ["INSIDE", false, [62, 37], [0, 0, 62, 37]],
  ["OUTSIDE", true, [62, 37], [-4, -4, 70, 45]],
  ["OUTSIDE", false, [62, 37], [-4, -4, 70, 45]],
  ["CENTER", true, [62, 37], [-2, -2, 66, 41]],
  ["CENTER", false, [62, 37], [-2, -2, 66, 41]],
])("a line 4 wide, %s, counted in its layout: %s", (strokeAlign, strokesIncludedInLayout, size, seen) => {
  const f = row(make("Frame"), "HORIZONTAL", 10);
  block(f, 42, 17);
  Object.assign(f, { strokes: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }], strokeWeight: 4, strokeAlign, strokesIncludedInLayout });
  expect([f.width, f.height]).toEqual(size);
  const { x, y, width, height } = f.absoluteRenderBounds;
  expect([x, y, width, height]).toEqual(seen);
});

test("a layer out of the row keeps its distance from what it is pinned to, in a part and in its copies", async () => {
  const c = row(make("Component"), "HORIZONTAL", 12);
  const { text, says } = await worded(c, "Label");
  const pin = (name: string, horizontal: string, vertical: string, x: number, y: number, w: number, h: number) => {
    const n = make("Frame");
    n.name = name;
    c.appendChild(n);
    Object.assign(n, { layoutPositioning: "ABSOLUTE", constraints: { horizontal, vertical } });
    n.resize(w, h);
    Object.assign(n, { x, y });
  };
  const [w, h] = [c.width, c.height];
  pin("right-top", "MAX", "MIN", w - 14, 4, 10, 10);
  pin("left-bottom", "MIN", "MAX", 4, h - 14, 10, 10);
  pin("ring", "STRETCH", "STRETCH", -3, -3, w + 6, h + 6);
  pin("middle", "CENTER", "CENTER", (w - 10) / 2, (h - 10) / 2, 10, 10);
  pin("line", "STRETCH", "MAX", 0, h - 2, w, 2);
  const near = (n: Any, [W, H]: number[]) => {
    const places: Record<string, number[]> = { "right-top": [W - 14, 4, 10, 10], "left-bottom": [4, H - 14, 10, 10], ring: [-3, -3, W + 6, H + 6], middle: [(W - 10) / 2, (H - 10) / 2, 10, 10], line: [0, H - 2, W, 2] };
    for (const k of n.children.slice(1)) box(k).forEach((v, i) => expect(v, `${k.name} ${i}`).toBeCloseTo(places[k.name][i], 3));
  };
  near(c, [w, h]);
  const copy = c.createInstance();
  near(copy, [w, h]);
  says(copy, "A much longer label");
  expect(copy.width).toBeGreaterThan(w + 50);
  near(copy, [copy.width, h]);
  text.characters = "Longer label too";
  expect(c.width).toBeGreaterThan(w + 50);
  near(c, [c.width, h]);
});

test("pinned to the right and as wide as its words, it grows to the left", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const c = make("Component");
  c.layoutMode = "HORIZONTAL";
  c.resize(200, 40);
  const b = row(make("Frame"));
  const text = make("Text");
  text.characters = "New";
  b.appendChild(text);
  c.appendChild(b);
  Object.assign(b, { layoutPositioning: "ABSOLUTE", constraints: { horizontal: "MAX", vertical: "MIN" } });
  Object.assign(b, { x: 200 - b.width - 5, y: 5 });
  text.characters = "Brand new";
  expect(b.x + b.width).toBeCloseTo(195, 3);
  const [inCopy] = c.createInstance().children;
  expect(inCopy.x + inCopy.width).toBeCloseTo(195, 3);
});

test.each(["HORIZONTAL", "VERTICAL"])("a layer may fill across a %s layout that is as big as what it holds, which stays so", (mode) => {
  const c = row(make("Component"), mode);
  const [big, small] = [block(c, 98, 34), block(c, 8, 8)];
  const [across, along] = mode === "HORIZONTAL" ? ["layoutSizingVertical", "height"] : ["layoutSizingHorizontal", "width"];
  small[across] = "FILL";
  expect([c[across], small[across], small[along]]).toEqual(["HUG", "FILL", big[along]]);
  expect(c.createInstance().children[1][along]).toBe(big[along]);
});

test("a box that is as big as what it holds keeps the size it had once it holds nothing: 100 by 100 at first", () => {
  const outer = row(make("Frame"));
  const inner = row(make("Frame"));
  outer.appendChild(inner);
  expect(box(inner)).toEqual([0, 0, 100, 100]);
  const held = block(inner, 30, 17);
  expect([inner.width, inner.height, outer.width]).toEqual([30, 17, 30]);
  held.remove();
  expect([inner.width, inner.height, outer.width]).toEqual([30, 17, 30]);
  inner.resize(16, 16);
  expect([inner.layoutSizingHorizontal, inner.layoutSizingVertical]).toEqual(["FIXED", "FIXED"]);
});

test("a slot fills a column of its own width, empty or not", () => {
  const c = row(make("Component"), "VERTICAL");
  c.resize(200, 50);
  c.layoutSizingVertical = "HUG";
  const slot = c.createSlot();
  slot.layoutSizingHorizontal = "FILL";
  expect([slot.width, slot.height]).toEqual([200, 100]);
  slot.layoutMode = "VERTICAL";
  slot.layoutSizingHorizontal = "FILL";
  slot.layoutSizingVertical = "HUG";
  expect([slot.width, slot.height]).toEqual([200, 100]);
  block(slot, 31, 17);
  expect([slot.width, slot.height]).toEqual([200, 17]);
  const [copy] = c.createInstance().children;
  expect([copy.width, copy.height]).toEqual([200, 17]);
});

test("a text style holds an underline's thickness and distance: its texts have them, in copies and with new words", async () => {
  const of = (t: Any) => [t.textDecoration, t.textDecorationThickness, t.textDecorationOffset];
  const alone = make("Text");
  await figma.loadFontAsync(alone.fontName);
  expect(of(alone)).toEqual(["NONE", null, null]);
  expect(() => (alone.textDecorationThickness = { unit: "PIXELS", value: 2 })).toThrow("in set_textDecorationThickness: Cannot set text decoration thickness on a non-underlined text range");
  alone.textDecoration = "UNDERLINE";
  expect(of(alone)).toEqual(["UNDERLINE", { unit: "AUTO" }, { unit: "AUTO" }]);

  const style = figma.createTextStyle() as Any;
  style.textDecoration = "UNDERLINE";
  style.textDecorationThickness = { unit: "PIXELS", value: 3 };
  const three = ["UNDERLINE", { unit: "PIXELS", value: 3 }, { unit: "AUTO" }];
  const part = make("Component");
  const { text, says } = await worded(part, "Words");
  await text.setTextStyleIdAsync(style.id);
  const copy = part.createInstance();
  says(copy, "Other words");
  expect([of(text), of(copy.children[0])]).toEqual([three, three]);
  // What a text has of its own is lost where its words are others.
  text.textDecorationThickness = { unit: "PIXELS", value: 2 };
  text.textDecorationOffset = { unit: "PIXELS", value: 4 };
  const other = part.createInstance();
  says(other, "Other words");
  expect([of(text), of(other.children[0])]).toEqual([["UNDERLINE", { unit: "PIXELS", value: 2 }, { unit: "PIXELS", value: 4 }], three]);
});

// The second round of questions, 24 December 2026, evening.
test("a number in a variable is a percentage where it is tied to how see-through a layer is", () => {
  const c = figma.variables.createVariableCollection("Numbers") as Any;
  const seen = (n: number) => {
    const v = figma.variables.createVariable(`n ${String(n).replace(".", ",")}`, c, "FLOAT");
    v.setValueForMode(c.modes[0].modeId, n);
    const r = make("Rectangle");
    r.setBoundVariable("opacity", v);
    const tied = r.opacity;
    r.setBoundVariable("opacity", null);
    return [tied, r.opacity].map((o) => Math.round(o * 1000) / 1000);
  };
  expect([seen(0.5), seen(50), seen(100)]).toEqual([[0.005, 0.005], [0.5, 0.5], [1, 1]]);
});

test("a line at 0% takes its room, a hidden one takes none", () => {
  const f = row(make("Frame"), "HORIZONTAL", 10);
  block(f, 42, 17);
  Object.assign(f, { strokeWeight: 4, strokeAlign: "INSIDE", strokesIncludedInLayout: true });
  const line = (more: object) => {
    f.strokes = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 }, ...more }];
    return [f.width, f.height];
  };
  expect([line({}), line({ opacity: 0 }), line({ visible: false })]).toEqual([[70, 45], [70, 45], [62, 37]]);
});

/** A set of two looks with words from one property, and a slot if asked. */
const twoLooks = async (slots = false) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const looks = ["Theme=Light, Fill=One", "Theme=Dark, Fill=One"].map((name) => {
    const c = row(make("Component"), "HORIZONTAL", 4);
    c.name = name;
    const text = make("Text");
    text.characters = "Old";
    c.appendChild(text);
    if (slots) c.createSlot();
    return c;
  });
  const set = figma.combineAsVariants(looks, figma.currentPage) as Any;
  set.name = "Set";
  const words = set.addComponentProperty("Words", "TEXT", "Old");
  for (const c of looks) c.children[0].componentPropertyReferences = { characters: words };
  return { set, looks, words };
};

test("a property deleted takes the copies' own words with it", async () => {
  const { set, looks, words } = await twoLooks();
  const copy = looks[1].createInstance();
  copy.setProperties({ [words]: "Own" });
  expect(copy.children[0].characters).toBe("Own");
  set.deleteComponentProperty(words);
  const text = looks[1].children[0];
  expect([copy.children[0].characters, text.characters, text.componentPropertyReferences]).toEqual(["Old", "Old", {}]);
  const again = set.addComponentProperty("Words", "TEXT", "Old");
  for (const c of looks) c.children[0].componentPropertyReferences = { characters: again };
  expect(copy.children[0].characters).toBe("Old");
  copy.setProperties({ [again]: "Own again" });
  expect(copy.children[0].characters).toBe("Own again");
});

test("a look deleted stays with its copies: they keep their words, what their slots hold and their size, and a new look takes their words over", async () => {
  const { set, looks, words } = await twoLooks(true);
  const copy = looks[1].createInstance();
  copy.setProperties({ [words]: "Own" });
  const own = make("Rectangle");
  own.name = "Mine";
  copy.children[1].appendChild(own);
  const before = [copy.children[0].characters, copy.children[1].children.map((n: Any) => n.name), copy.width];
  looks[1].remove();
  const main = await copy.getMainComponentAsync();
  expect([main.name, main.removed, main.parent]).toEqual(["Set/Dark/One", false, null]);
  expect([copy.children[0].characters, copy.children[1].children.map((n: Any) => n.name), copy.width]).toEqual(before);
  const fresh = row(make("Component"), "HORIZONTAL", 4);
  fresh.name = "Theme=Dark, Fill=One";
  set.appendChild(fresh);
  const text = make("Text");
  text.characters = "Old";
  fresh.appendChild(text);
  text.componentPropertyReferences = { characters: words };
  copy.swapComponent(fresh);
  expect([copy.children[0].characters, copy.children.length]).toEqual(["Own", 1]);
});

test.each(["Mine", "Theme=Light"])("nothing can be read of a part with a look called %s, nor of its copies", async (name) => {
  const { set, looks } = await twoLooks();
  const copy = looks[0].createInstance();
  looks[1].name = name;
  expect(() => set.componentPropertyDefinitions).toThrow(/existing errors/);
  expect(() => copy.componentProperties).toThrow(/existing errors/);
  looks[1].name = "Theme=Dark, Fill=One";
  expect(Object.keys(set.componentPropertyDefinitions).map((k) => k.split("#")[0])).toEqual(["Words", "Theme", "Fill"]);
});

test("a slot whose property is deleted stays a slot, with what it holds and no property", async () => {
  const { set, looks } = await twoLooks();
  const [slot, second] = looks.map((c) => c.createSlot());
  const names = () => Object.keys(set.componentPropertyDefinitions).map((k) => k.split("#")[0]).filter((k) => k.startsWith("Slot"));
  expect(names()).toEqual(["Slot", "Slot 2"]);
  const { slotContentId } = slot.componentPropertyReferences;
  second.componentPropertyReferences = { slotContentId };
  expect(second.name).toBe("Slot");
  slot.appendChild(make("Rectangle"));
  set.deleteComponentProperty(slotContentId);
  expect([slot.type, slot.componentPropertyReferences, slot.children.length, names()]).toEqual(["SLOT", {}, 1, ["Slot 2"]]);
});

test("slots of one name in parts that are made looks of one are one property from then on", async () => {
  const { set, looks } = await twoLooks(true);
  const keys = Object.keys(set.componentPropertyDefinitions).filter((k) => k.startsWith("Slot"));
  expect([keys.length, looks.map((c) => c.children[1].componentPropertyReferences.slotContentId)]).toEqual([1, [keys[0], keys[0]]]);
});

test("a text shows its style's numbers, those a variable gives it too", async () => {
  const c = figma.variables.createVariableCollection("Numbers") as Any;
  const style = figma.createTextStyle() as Any;
  const text = make("Text");
  await figma.loadFontAsync(text.fontName);
  text.characters = "Words";
  await text.setTextStyleIdAsync(style.id);
  for (const [f, n] of [["lineHeight", 30], ["letterSpacing", 2], ["fontSize", 18]] as const) {
    const v = figma.variables.createVariable(f, c, "FLOAT");
    v.setValueForMode(c.modes[0].modeId, n);
    style.setBoundVariable(f, v);
  }
  expect([text.lineHeight, text.letterSpacing, text.fontSize]).toEqual([{ unit: "PIXELS", value: 30 }, { unit: "PIXELS", value: 2 }, 18]);
});

test.each(["VERTICAL", "HORIZONTAL"])("a %s layout as big as what it holds stays so when all of that fills it across", async (mode) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const c = row(make("Component"), mode, 2);
  const boxes = ["One", "Three words here"].map((characters) => {
    const b = row(make("Frame"), "HORIZONTAL", 1);
    const text = make("Text");
    text.characters = characters;
    b.appendChild(text);
    c.appendChild(b);
    return b;
  });
  const [short, long] = boxes.map((b) => [b.width, b.height]);
  const before = [c.width, c.height];
  for (const b of boxes) b[mode === "VERTICAL" ? "layoutSizingHorizontal" : "layoutSizingVertical"] = "FILL";
  expect([c.width, c.height]).toEqual(before);
  expect(boxes.map((b) => [b.width, b.height])).toEqual(mode === "VERTICAL" ? [long, long] : [short, long]);
});

test("a slot's line can take room too", () => {
  const c = row(make("Component"));
  const slot = c.createSlot();
  slot.layoutMode = "HORIZONTAL";
  slot.layoutSizingHorizontal = slot.layoutSizingVertical = "HUG";
  block(slot, 25, 17);
  const thin = [slot.width, slot.height];
  Object.assign(slot, { strokes: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }], strokeWeight: 3, strokeAlign: "INSIDE" });
  slot.strokesIncludedInLayout = true;
  expect([thin, slot.strokesIncludedInLayout, slot.width, slot.height]).toEqual([[25, 17], true, 31, 23]);
});

test("a drawing is as wide as it says, whatever comes before that", () => {
  const n = figma.createNodeFromSvg('<svg xmlns="http://www.w3.org/2000/svg" stroke-width="2" width="16" height="12" viewBox="0 0 24 18"><path stroke="#000" stroke-width="2" d="M0 0L24 18"/></svg>');
  expect([n.width, n.height]).toEqual([16, 12]);
});

// The third and the fourth round, the same evening.
test.each<[string, string[], string]>([
  ["COLOR", ["ALL_FILLS", "STROKE_COLOR"], "ALL_FILLS STROKE_COLOR"],
  ["COLOR", ["ALL_FILLS", "FRAME_FILL"], "refused"],
  ["COLOR", ["ALL_SCOPES", "ALL_FILLS"], "refused"],
  ["FLOAT", ["COLOR_OPACITY"], "COLOR_OPACITY"],
  ["FLOAT", ["TEXT_CONTENT", "OPACITY"], "TEXT_CONTENT OPACITY"],
  ["FLOAT", ["GAP", "GAP"], "refused"],
  ["FLOAT", [], ""],
  ["STRING", ["FONT_FAMILY", "FONT_STYLE"], "FONT_STYLE FONT_FAMILY"],
  ["BOOLEAN", ["ALL_SCOPES"], "ALL_SCOPES"],
  ["BOOLEAN", [], "refused"],
])("a %s offered in %j: %s", (type, scopes, reads) => {
  const c = figma.variables.createVariableCollection("Offered") as Any;
  const v = figma.variables.createVariable("it", c, type as VariableResolvedDataType);
  expect(v.scopes).toEqual(["ALL_SCOPES"]);
  if (reads === "refused") expect(() => (v.scopes = scopes as VariableScope[])).toThrow("Invalid scope for this variable type");
  else {
    v.scopes = scopes as VariableScope[];
    expect(v.scopes.join(" ")).toBe(reads);
  }
});

/** The width and height of a box and of what it holds, after each of the changes. */
const sizes = (n: Any) => [n, ...n.children].map((c) => [c.width, c.height].map((v) => Math.round(v * 100) / 100));
const FILLS: [string, string, number[][][]][] = [
  ["HORIZONTAL", "along", [[[230, 34], [82, 17], [54, 19], [50, 30], [40, 20]], [[230, 38], [61.33, 34], [63.33, 19], [61.33, 30], [40, 20]], [[230, 38], [56, 34], [58, 19], [56, 30], [56, 20]]]],
  ["HORIZONTAL", "across", [[[230, 34], [82, 30], [54, 19], [50, 30], [40, 20]], [[230, 24], [82, 20], [54, 20], [50, 20], [40, 20]], [[230, 23], [82, 19], [54, 19], [50, 19], [40, 19]]]],
  ["VERTICAL", "along", [[[86, 90], [82, 17], [54, 19], [50, 30], [40, 20]], [[86, 90], [82, 21.33], [54, 23.33], [50, 21.33], [40, 20]], [[86, 90], [82, 21], [54, 23], [50, 21], [40, 21]]]],
  ["VERTICAL", "across", [[[58, 107], [54, 34], [54, 19], [50, 30], [40, 20]], [[58, 107], [54, 34], [54, 19], [54, 30], [40, 20]], [[86, 90], [82, 17], [82, 19], [82, 30], [82, 20]]]],
];
test.each(FILLS)("a %s box that hugs, and what it holds fills it %s: the words, then the boxes, then all", async (mode, way, seen) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const c = row(make("Frame"), mode, 2);
  /** Words as wide here as they were there. */
  const words = (characters: string, width: number) => {
    const t = make("Text");
    Object.assign(t, { characters, fontSize: width / characters.length / 0.6, lineHeight: { unit: "PIXELS", value: 17 } });
    return t;
  };
  const inside = row(make("Frame"), "HORIZONTAL", 1);
  inside.appendChild(words("In a box", 52));
  const [fixed, plain] = [make("Frame"), make("Rectangle")];
  fixed.resize(50, 30);
  plain.resize(40, 20);
  const all = [words("Some words", 82), inside, fixed, plain];
  for (const n of all) c.appendChild(n);
  expect(sizes(c)).toEqual([mode === "HORIZONTAL" ? [230, 34] : [86, 90], [82, 17], [54, 19], [50, 30], [40, 20]]);
  const field = (mode === "HORIZONTAL") === (way === "along") ? "layoutSizingHorizontal" : "layoutSizingVertical";
  for (const [i, some] of [all.slice(0, 1), all.slice(1, 3), all.slice(3)].entries()) {
    for (const n of some) n[field] = "FILL";
    expect(sizes(c), `step ${i + 1}`).toEqual(seen[i]);
  }
  expect([c[field], all[0].textAutoResize]).toEqual(["HUG", field === "layoutSizingHorizontal" ? "HEIGHT" : "NONE"]);
});

test("a column with a least width: what fills it is as wide as that leaves, and as a wider copy does", () => {
  const c = row(make("Component"), "VERTICAL", 4);
  const [a, b] = [row(make("Frame")), row(make("Frame"))];
  block(a, 28, 17);
  block(b, 117, 17);
  for (const n of [a, b]) c.appendChild(n);
  expect(sizes(c)).toEqual([[125, 42], [28, 17], [117, 17]]);
  c.minWidth = 180;
  expect(sizes(c)).toEqual([[180, 42], [28, 17], [117, 17]]);
  for (const n of [a, b]) n.layoutSizingHorizontal = "FILL";
  expect(sizes(c)).toEqual([[180, 42], [172, 17], [172, 17]]);
  const copy = c.createInstance();
  copy.resize(240, copy.height);
  expect(sizes(copy)).toEqual([[240, 42], [232, 17], [232, 17]]);
  expect(sizes(c)[0]).toEqual([180, 42]);
});

test("words that fill their row break into lines, and stop after as many as they may have", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const f = row(make("Frame"));
  f.resize(160, 60);
  const t = make("Text");
  Object.assign(t, { characters: "Some words that go on for a while longer", fontSize: 10, lineHeight: { unit: "PIXELS", value: 17 } });
  f.appendChild(t);
  block(f, 16, 16);
  t.layoutSizingHorizontal = "FILL";
  const now = () => [t.width, t.height, t.textAutoResize, t.maxLines, t.layoutSizingHorizontal, t.layoutSizingVertical];
  expect(now()).toEqual([144, 34, "HEIGHT", null, "FILL", "HUG"]);
  t.textTruncation = "ENDING";
  expect(now()).toEqual([144, 17, "HEIGHT", 1, "FILL", "HUG"]);
  t.maxLines = 2;
  expect(now()).toEqual([144, 34, "HEIGHT", 2, "FILL", "HUG"]);
});

test("the first lines of words can't be lined up in a column", () => {
  const says = "in set_counterAxisAlignItems: counterAxisAlignItems = BASELINE can only be set when layoutMode === HORIZONTAL";
  expect(() => (row(make("Frame"), "VERTICAL").counterAxisAlignItems = "BASELINE")).toThrow(says);
  const f = row(make("Frame"));
  f.counterAxisAlignItems = "BASELINE";
  f.layoutMode = "VERTICAL";
  expect(f.counterAxisAlignItems).toBe("BASELINE");
});

test("a slot's property deleted: a copy with something of its own there loses it, and the slot with it, until the part has one again", async () => {
  const { set, looks } = await twoLooks(true);
  const name = (n: Any, words: string) => Object.assign(n, { name: words });
  for (const c of looks) c.children[1].appendChild(name(make("Rectangle"), "Start"));
  const [own, never] = [looks[0].createInstance(), looks[0].createInstance()];
  own.children[1].appendChild(name(make("Rectangle"), "Mine"));
  const slots = () => [own, never].map((i) => [i.children[1].type, i.children[1].children.map((n: Any) => n.name)]);
  expect(slots()).toEqual([["SLOT", ["Start", "Mine"]], ["SLOT", ["Start"]]]);
  set.deleteComponentProperty(looks[0].children[1].componentPropertyReferences.slotContentId);
  expect(slots()).toEqual([["FRAME", ["Start"]], ["SLOT", ["Start"]]]);
  const old = looks[0].children[1];
  const fresh = looks[0].createSlot();
  for (const n of [...old.children]) fresh.appendChild(n);
  looks[0].insertChild(1, fresh);
  old.remove();
  expect(slots()).toEqual([["SLOT", ["Start"]], ["SLOT", ["Start"]]]);
});

test("what a person puts in a copy's slot stays when the copy shows another look, in a box of its part too", async () => {
  const { set, looks } = await twoLooks();
  let shared = "";
  for (const c of looks) {
    const inside = row(make("Frame"), "VERTICAL", 3);
    c.appendChild(inside);
    const slot = c.createSlot();
    inside.appendChild(slot);
    const its = slot.componentPropertyReferences.slotContentId;
    if (shared) {
      slot.componentPropertyReferences = { slotContentId: shared };
      set.deleteComponentProperty(its);
    } else shared = its;
    block(slot, 10, 10).name = "Start";
  }
  const copy = looks[0].createInstance();
  const held = () => copy.children[1].children[0].children.map((n: Any) => n.name);
  block(copy.children[1].children[0], 5, 5).name = "Mine";
  expect(held()).toEqual(["Start", "Mine"]);
  copy.swapComponent(looks[1]);
  expect(held()).toEqual(["Start", "Mine"]);
});

test("words hold no layers, and say so by having none", () => {
  expect(make("Text").children).toBeUndefined();
  expect(["Text", "Rectangle", "Frame", "Component"].map((type) => "children" in make(type as "Text"))).toEqual([false, false, true, true]);
  expect("children" in make("Component").createInstance()).toBe(true);
});

/** A variable of a colour. */
const colour = (r: number, g: number, b: number, a = 1) => {
  const c = figma.variables.createVariableCollection("Colours") as Any;
  const v = figma.variables.createVariable("it", c, "COLOR");
  const is = (r: number, g: number, b: number, a = 1) => v.setValueForMode(c.modes[0].modeId, { r, g, b, a });
  is(r, g, b, a);
  return { v, is, alias: figma.variables.createVariableAlias(v) };
};
const DOWN = [[0, 1, 0], [-1, 0, 1]];
const stops = (...at: number[]) => at.map((position, i) => ({ position, color: { r: i % 2, g: 0, b: 0, a: 1 } }));

test("a gradient keeps each stop's tie, and shows what its variable is by now, in copies too", () => {
  const [red, blue] = [colour(1, 0, 0), colour(0, 0, 1, 0.5)];
  const c = make("Component");
  const stop = (position: number, { alias }: ReturnType<typeof colour>) => ({ position, color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: alias } });
  c.fills = [{ type: "GRADIENT_LINEAR", gradientTransform: DOWN, gradientStops: [stop(0, red), stop(1, blue)] }];
  const read = (r: object) => [{ type: "GRADIENT_LINEAR", visible: true, opacity: 1, blendMode: "NORMAL", gradientTransform: DOWN, gradientStops: [{ position: 0, color: r, boundVariables: { color: red.alias } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 0.5 }, boundVariables: { color: blue.alias } }] }];
  expect(c.fills).toEqual(read({ r: 1, g: 0, b: 0, a: 1 }));
  expect(c.boundVariables).toEqual({ fills: [red.alias, blue.alias] });
  red.is(1, 1, 0);
  expect(c.fills).toEqual(read({ r: 1, g: 1, b: 0, a: 1 }));
  expect(c.createInstance().fills).toEqual(read({ r: 1, g: 1, b: 0, a: 1 }));
});

test("a gradient's stops may come in any order and share a place, but not lie outside it", () => {
  const n = make("Rectangle");
  const set = (...at: number[]) => {
    n.fills = [{ type: "GRADIENT_LINEAR", gradientTransform: DOWN, gradientStops: stops(...at) }];
    return n.fills[0].gradientStops.map((s: Any) => s.position);
  };
  expect([set(0.75, 0.25), set(0, 0.5, 0.5, 1), set(0)]).toEqual([[0.75, 0.25], [0, 0.5, 0.5, 1], [0]]);
  expect(() => set(0, 1.5)).toThrow('Property "fills" failed validation: Too big: expected number to be <=1 at [0].gradientStops[1].position');
  expect(() => set(-0.5, 1)).toThrow('Property "fills" failed validation: Too small: expected number to be >=0 at [0].gradientStops[0].position');
});

test("a shadow says of itself that it shows behind what is seen through, and follows its variable, how faint it is too", () => {
  const faint = colour(0, 0, 0, 0.25);
  const shadow = { type: "DROP_SHADOW", visible: true, radius: 4, color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 4 }, spread: 0, blendMode: "NORMAL" } as const;
  const tied = figma.variables.setBoundVariableForEffect(shadow, "color", faint.v);
  expect(tied).toEqual({ ...shadow, boundVariables: { color: faint.alias } });
  expect(shadow).not.toHaveProperty("boundVariables");
  const c = make("Component");
  c.effects = [tied, { ...shadow, type: "INNER_SHADOW" }];
  const read = (a: number) => [{ ...shadow, color: { r: 0, g: 0, b: 0, a }, boundVariables: { color: faint.alias }, showShadowBehindNode: true }, { ...shadow, type: "INNER_SHADOW", boundVariables: {} }];
  expect(c.effects).toEqual(read(0.25));
  expect(c.boundVariables).toEqual({ effects: [faint.alias] });
  faint.is(0, 0, 0, 0.5);
  expect(c.createInstance().effects).toEqual(read(0.5));
});

test("smoothed corners go from 0 to 1, and copies have them", () => {
  const c = make("Component");
  expect([c.cornerSmoothing, make("Rectangle").cornerSmoothing]).toEqual([0, 0]);
  c.cornerSmoothing = 0.75;
  expect(c.createInstance().cornerSmoothing).toBe(0.75);
  expect(() => (c.cornerSmoothing = 1.5)).toThrow('Property "cornerSmoothing" failed validation: Too big: expected number to be <=1');
});

const shadow = (y: number, spread = 0, radius = 0) => ({ type: "DROP_SHADOW", visible: true, blendMode: "NORMAL", color: { r: 1, g: 0, b: 0, a: 1 }, offset: { x: 0, y }, spread, radius });
test.each<[string, Any, Any, number[]]>([
  ["moved down", {}, shadow(10), [0, 0, 0, 10]],
  ["grown", {}, shadow(10, 4), [4, 0, 4, 14]],
  ["made smaller", {}, shadow(10, -4), [0, 0, 0, 6]],
  ["soft", {}, shadow(0, 0, 8), [8, 8, 8, 8]],
  ["round a line outside", { strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }], strokeWeight: 4, strokeAlign: "OUTSIDE" }, shadow(8), [4, 4, 4, 12]],
  ["round a line inside", { strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }], strokeWeight: 4 }, shadow(8), [0, 0, 0, 8]],
  ["of a box with no colour", { fills: [] }, shadow(10), [0, 0, 0, 0]],
  ["inside", {}, { ...shadow(10, 4), type: "INNER_SHADOW" }, [0, 0, 0, 0]],
])("how far past its box a shadow reaches, left, up, right and down: %s", (_, look, effect, past) => {
  const f = make("Frame");
  Object.assign(f, look, { effects: [effect] });
  const [b, r] = [f.absoluteBoundingBox, f.absoluteRenderBounds];
  expect([b.x - r.x, b.y - r.y, r.x + r.width - b.x - b.width, r.y + r.height - b.y - b.height]).toEqual(past);
});

test("a shadow of words can't be grown", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const t = make("Text");
  t.effects = [shadow(1, 4, 2)];
  expect(t.effects[0]).toMatchObject({ spread: 0, radius: 2 });
});

const SHAPES = `<path d="M4 4h16v16H4z" fill="#000"/>`;
test.each<[string, string, Any]>([
  ["a mask on a group", `<mask id="a"><rect width="24" height="24" fill="#fff"/></mask><g mask="url(#a)">${SHAPES}</g>`, ["GROUP", ["GROUP", "mask", ["VECTOR"]], ["GROUP", ["VECTOR"]]]],
  ["a mask with a hole", `<mask id="a"><rect width="24" height="24" fill="#fff"/><circle cx="12" cy="12" r="5" fill="#000"/></mask><path mask="url(#a)" d="M2 2h20v20H2z" fill="#000"/>`, ["GROUP", ["GROUP", "mask", ["VECTOR"], ["VECTOR"]], ["VECTOR"]]],
  ["a clip path", `<clipPath id="a"><circle cx="12" cy="12" r="8"/></clipPath><path clip-path="url(#a)" d="M2 2h20v20H2z" fill="#000"/>`, ["GROUP", ["GROUP", "mask", ["VECTOR"]], ["VECTOR"]]],
  ["a faded group", `<g opacity="0.4">${SHAPES}</g>`, ["GROUP", ["VECTOR"]]],
  ["a shape with a transform", `<path transform="rotate(45 12 12)" d="M6 6h12v12H6z" fill="#000"/>`, ["VECTOR"]],
])("what a drawing becomes: %s", (_, inside, becomes) => {
  const see = (n: Any): Any => [n.type, ...(n.isMask ? ["mask"] : []), ...(n.children ?? []).map(see)];
  const drawing = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">${inside}</svg>`) as Any;
  expect(see(drawing)).toEqual(["FRAME", becomes]);
  const group = drawing.findAll((n: Any) => n.type === "GROUP")[0];
  // A group has no colour and no line of its own, and says nothing when asked for one.
  if (group) expect([group.fills, group.strokes, group.strokeWeight]).toEqual([undefined, undefined, undefined]);
});

test("a duplicate a plugin makes lands on the page, not beside what it was made from", async () => {
  const { set, looks } = await twoLooks();
  const twin = looks[1].clone();
  expect([twin.parent, twin.name, set.children.length]).toEqual([figma.currentPage, looks[1].name, 2]);
});

test("a part with two looks of one name says nothing about itself, and neither do its copies", async () => {
  const { set, looks } = await twoLooks();
  const copy = looks[0].createInstance();
  set.appendChild(looks[1].clone());
  expect(() => set.componentPropertyDefinitions).toThrow("in get_componentPropertyDefinitions: Component set has existing errors");
  expect(() => copy.componentProperties).toThrow("in get_componentProperties: Component set for node has existing errors");
});

test("a look that is deleted is the same one to its copies, with all that is written on it", async () => {
  const { looks } = await twoLooks();
  looks[1].setSharedPluginData("probe", "key", "dark");
  const copy = looks[1].createInstance();
  const id = looks[1].id;
  looks[1].remove();
  const main = (await copy.getMainComponentAsync()) as Any;
  expect([main.id === id, main.getSharedPluginData("probe", "key"), main.getSharedPluginDataKeys("probe"), copy.getSharedPluginData("probe", "key")]).toEqual([true, "dark", ["key"], "dark"]);
});

test("a collection that is removed takes its variables with it", async () => {
  const { v } = colour(1, 0, 0);
  const [c] = (await figma.variables.getLocalVariableCollectionsAsync()) as Any[];
  c.remove();
  expect([await figma.variables.getLocalVariableCollectionsAsync(), await figma.variables.getVariableByIdAsync(v.id)]).toEqual([[], null]);
});

test.each(["Frame", "Component", "slot"])("a %s counts the room its line takes from the moment it is a row, and still once it was none for a while", (kind) => {
  const n = kind === "slot" ? make("Component").createSlot() : make(kind as "Frame");
  const says = [n.strokesIncludedInLayout];
  for (const mode of ["HORIZONTAL", "NONE", "VERTICAL"]) {
    n.layoutMode = mode;
    says.push(n.strokesIncludedInLayout);
  }
  expect(says).toEqual([false, true, true, true]);
});

test("a slot's property can be made by its name, but not without a value", async () => {
  const { set, looks } = await twoLooks(true);
  set.deleteComponentProperty(looks[0].children[1].componentPropertyReferences.slotContentId);
  expect(() => set.addComponentProperty("Slot", "SLOT")).toThrow("Required value missing");
  const id = set.addComponentProperty("Slot", "SLOT", "");
  for (const c of looks) c.children[1].componentPropertyReferences = { slotContentId: id };
  expect(looks.map((c: Any) => [c.children[1].type, c.children[1].name])).toEqual([["SLOT", "Slot"], ["SLOT", "Slot"]]);
});

test.each([[1.4, 2, 3], [19.5, 20, 39], [22.4, 23, 45], [22.6, 23, 46]])("words in lines %s high: one takes %s and two take %s, rounded up to whole pixels", async (value, one, two) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const heights = ["Words", "Words\nand more"].map((characters) => Object.assign(make("Text"), { characters, lineHeight: { unit: "PIXELS", value } }).height);
  expect(heights).toEqual([one, two]);
});

test.each<[string, number, number, number[]]>([
  ["MIN", 100, 8, [4, 52, 110]],
  ["MIN", 220, 0, [4, 44, 94]],
  ["CENTER", 100, 8, [-33, 15, 73]],
  ["CENTER", 220, 8, [27, 75, 133]],
  ["MAX", 100, 8, [-70, -22, 36]],
  ["MAX", 220, 0, [66, 106, 156]],
  ["SPACE_BETWEEN", 100, 8, [4, 44, 94]],
  ["SPACE_BETWEEN", 220, 8, [4, 75, 156]],
])("a row that puts what it holds %s, %s wide and with a gap of %s: where each stands, with room for all or not", (primaryAxisAlignItems, width, itemSpacing, at) => {
  const f = row(make("Frame"), "HORIZONTAL", 4);
  const held = [40, 50, 60].map((w) => block(f, w, 10));
  Object.assign(f, { itemSpacing, primaryAxisAlignItems });
  f.resize(width, 18);
  expect(held.map((b) => [b.x, b.y])).toEqual(at.map((x) => [x, 4]));
});

test("a row as big as what it holds leaves its gap out when it spreads what is in it, until it has a least width", () => {
  const f = row(make("Frame"), "HORIZONTAL", 4);
  const held = [40, 50].map((w) => block(f, w, 10));
  f.itemSpacing = 8;
  expect(f.width).toBe(106);
  f.primaryAxisAlignItems = "SPACE_BETWEEN";
  expect([f.width, f.itemSpacing, ...held.map((b) => b.x)]).toEqual([98, 8, 4, 44]);
  f.minWidth = 200;
  expect([f.width, ...held.map((b) => b.x)]).toEqual([200, 4, 146]);
});

test("an empty box holds its row open by the size it has, but not where it fills", () => {
  const f = row(make("Frame"), "HORIZONTAL", 2);
  block(f, 20, 10);
  const empty = row(make("Frame"), "HORIZONTAL", 3);
  f.appendChild(empty);
  expect([box(f), box(empty)]).toEqual([[0, 0, 124, 104], [22, 2, 100, 100]]);
  empty.layoutSizingVertical = "FILL";
  expect([box(f), box(empty)]).toEqual([[0, 0, 124, 14], [22, 2, 100, 10]]);
});

test("what fills along a row fills along the column it becomes, and keeps the width it had", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const f = make("Frame");
  f.layoutMode = "HORIZONTAL";
  f.resize(200, 100);
  const text = Object.assign(make("Text"), { characters: "Words", textAutoResize: "HEIGHT" });
  const held = [block(f, 20, 20), text];
  f.appendChild(text);
  for (const n of held) n.layoutSizingHorizontal = "FILL";
  f.layoutMode = "VERTICAL";
  expect(held.map((n) => [n.layoutSizingHorizontal, n.layoutSizingVertical, n.width, n.height])).toEqual([["FIXED", "FILL", 100, 50], ["FIXED", "FILL", 100, 50]]);
});

test("a copy with a size of its own, given another look: it takes the new one's width, and keeps the height both have", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const looks = ["Words", "Longer words"].map((characters, i) => {
    const c = Object.assign(row(make("Component"), "HORIZONTAL", 4), { name: `Is=${i}` });
    c.appendChild(Object.assign(make("Text"), { characters }));
    return c;
  });
  figma.combineAsVariants(looks, figma.currentPage);
  const copy = looks[0].createInstance();
  copy.resize(240, 60);
  copy.swapComponent(looks[1]);
  expect([copy.width, copy.height, copy.layoutSizingHorizontal, copy.layoutSizingVertical]).toEqual([looks[1].width, 60, "FIXED", "FIXED"]);
  copy.opacity = 0.5;
  copy.layoutSizingHorizontal = "HUG";
  copy.swapComponent(looks[0]);
  expect([copy.width, copy.height, copy.opacity]).toEqual([looks[0].width, 60, 0.5]);
});

test("a copy given a width of its own is tied to its original's variable no longer, and its original still is", () => {
  const part = row(make("Component"));
  const size = figma.variables.createVariable("size", figma.variables.createVariableCollection("Sizes"), "FLOAT");
  size.setValueForMode(Object.keys(size.valuesByMode)[0], 40);
  part.setBoundVariable("width", size);
  const copy = part.createInstance();
  expect([copy.width, copy.boundVariables.width?.id]).toEqual([40, size.id]);
  copy.resize(90, copy.height);
  expect([copy.width, copy.boundVariables.width]).toEqual([90, undefined]);
  expect([part.width, part.boundVariables.width?.id]).toEqual([40, size.id]);
});

test("a copy that fills stays as wide as its box in another look, and one with a least width no narrower", async () => {
  const looks = [30, 50].map((w, i) => {
    const c = Object.assign(row(make("Component")), { name: `Is=${i}` });
    block(c, w, 25);
    return c;
  });
  figma.combineAsVariants(looks, figma.currentPage);
  const f = make("Frame");
  f.layoutMode = "VERTICAL";
  f.resize(300, 200);
  const copy = looks[0].createInstance();
  f.appendChild(copy);
  copy.layoutSizingHorizontal = "FILL";
  copy.swapComponent(looks[1]);
  expect([copy.width, copy.layoutSizingHorizontal, copy.layoutSizingVertical]).toEqual([300, "FILL", "HUG"]);
  copy.layoutSizingHorizontal = "HUG";
  copy.minWidth = 120;
  copy.swapComponent(looks[0]);
  expect([copy.width, copy.layoutSizingHorizontal, copy.minWidth]).toEqual([120, "HUG", 120]);
});

test.each([["LEFT", "MAX"], ["LEFT", "CENTER"], ["RIGHT", "MAX"], ["CENTER", "CENTER"]])("words out of the row, lined up %s and held %s, grow away from the side they are lined up with, in copies too", async (textAlignHorizontal, horizontal) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const c = make("Component");
  c.layoutMode = "HORIZONTAL";
  c.resize(200, 40);
  const text = Object.assign(make("Text"), { characters: "3", textAlignHorizontal });
  c.appendChild(text);
  Object.assign(text, { layoutPositioning: "ABSOLUTE", constraints: { horizontal, vertical: "MIN" } });
  text.x = 150;
  const key = c.addComponentProperty("Words", "TEXT", "3");
  text.componentPropertyReferences = { characters: key };
  const copy = c.createInstance();
  const at = (n: Any) => ({ LEFT: n.x, RIGHT: n.x + n.width, CENTER: n.x + n.width / 2 })[textAlignHorizontal] as number;
  const was = at(text);
  copy.setProperties({ [key]: "99 and more" });
  expect(at(copy.children[0])).toBeCloseTo(was, 3);
  text.characters = "99 and more";
  expect(at(text)).toBeCloseTo(was, 3);
  c.resize(300, 40);
  expect(at(text)).toBeCloseTo(was + (horizontal === "MAX" ? 100 : 50), 3);
});

test("a copy of a row, held to the right, keeps its side when its part grows, and one held to both sides its width", () => {
  const badge = make("Component");
  badge.layoutMode = "HORIZONTAL";
  badge.resize(30, 20);
  const c = make("Component");
  c.layoutMode = "VERTICAL";
  c.resize(200, 100);
  const [right, both] = ["MAX", "STRETCH"].map((horizontal) => {
    const copy = badge.createInstance();
    c.appendChild(copy);
    return Object.assign(copy, { layoutPositioning: "ABSOLUTE", constraints: { horizontal, vertical: "MIN" } });
  });
  Object.assign(right, { x: 162, y: 4 });
  both.resize(180, 20);
  Object.assign(both, { x: 10, y: 40 });
  c.resize(300, 100);
  badge.resize(50, 20);
  expect([box(right), box(both)]).toEqual([[242, 4, 50, 20], [10, 40, 280, 20]]);
  c.appendChild(right);
  expect([right.layoutPositioning, right.constraints.horizontal, box(right)]).toEqual(["ABSOLUTE", "MAX", [242, 4, 50, 20]]);
});

test("a colour from a variable reads as the variable is now, how see-through it is too, and stays once that is gone", () => {
  const c = figma.variables.createVariableCollection("Colours");
  const v = figma.variables.createVariable("it", c, "COLOR");
  v.setValueForMode(c.modes[0].modeId, { r: 1, g: 0, b: 0, a: 0.25 });
  const n = make("Rectangle");
  n.fills = [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v)];
  expect(n.fills).toMatchObject([{ color: { r: 1, g: 0, b: 0 }, opacity: 0.25 }]);
  v.setValueForMode(c.modes[0].modeId, { r: 0, g: 1, b: 0, a: 1 });
  expect(n.fills).toMatchObject([{ color: { r: 0, g: 1, b: 0 }, opacity: 1 }]);
  c.remove();
  expect(n.fills).toMatchObject([{ color: { r: 0, g: 1, b: 0 }, opacity: 1, boundVariables: { color: { id: v.id } } }]);
});

test("a copy may be made smaller with all its lines, and says by how much; made smaller only in size, its lines stay as wide", () => {
  const icon = make("Component");
  icon.resize(24, 24);
  const drawing = figma.createNodeFromSvg('<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M4 12h16" stroke="#000" stroke-width="2"/></svg>');
  icon.appendChild(drawing);
  drawing.constraints = { horizontal: "SCALE", vertical: "SCALE" };
  const line = (copy: Any) => copy.children[0].children[0].strokeWeight;
  const [sized, scaled] = [icon.createInstance(), icon.createInstance()];
  sized.resize(16, 16);
  scaled.rescale(16 / 24);
  expect([sized.width, sized.scaleFactor, line(sized)]).toEqual([16, 1, 2]);
  expect([scaled.width, scaled.height]).toEqual([16, 16]);
  expect(scaled.scaleFactor).toBeCloseTo(0.667, 3);
  expect(line(scaled)).toBeCloseTo(1.333, 3);
  const button = row(make("Component"), "HORIZONTAL", 6);
  button.appendChild(scaled);
  const inCopy = button.createInstance().children[0] as Any;
  expect(box(inCopy)).toEqual([6, 6, 16, 16]);
  expect(line(inCopy)).toBeCloseTo(1.333, 3);
  scaled.rescale(1);
  expect(scaled.width).toBe(16);
});

test("a drawing can be made a part as it is: it lays nothing out, and cuts off what lies outside it", () => {
  const drawing = figma.createNodeFromSvg('<svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 12h16"/><g><path d="M4 4h4v4H4z"/></g></svg>');
  const part = (figma as Any).createComponentFromNode(drawing);
  expect([part.type, part.name, box(part), part.layoutMode, part.clipsContent]).toEqual(["COMPONENT", "Frame", [0, 0, 24, 24], "NONE", true]);
  expect(part.children.map((n: Any) => [n.type, n.constraints, n.fills?.length])).toEqual([["VECTOR", { horizontal: "SCALE", vertical: "SCALE" }, 1], ["GROUP", undefined, undefined]]);
  expect((drawing as Any).removed).toBe(true);
  expect(part.createInstance().children).toHaveLength(2);
});

test("a colour written as color() in a drawing comes out black", () => {
  const drawing = figma.createNodeFromSvg('<svg width="24" height="24" viewBox="0 0 24 24"><path fill="color(srgb 1 0 0)"/><path fill="rgb(255, 0, 0)"/><path stroke="#0f0" fill="none"/></svg>') as Any;
  const [black, red, green] = [[0, 0, 0], [1, 0, 0], [0, 1, 0]].map(([r, g, b]) => ({ r, g, b }));
  expect(drawing.children.map((n: Any) => [...n.fills, ...n.strokes].map((p: Any) => p.color))).toEqual([[black], [red], [green]]);
});

test("no more than 100 kB can be kept in one place", () => {
  const n = make("Rectangle");
  n.setSharedPluginData("some_space", "all", "x".repeat(90_000));
  expect(() => n.setSharedPluginData("some_space", "all", "x".repeat(110_000))).toThrow("in setSharedPluginData: This pluginData entry exceeds 100 kB per entry limit.");
});

test("a copy of a part whose words are in a font that isn't loaded can say something else, but nobody can write on them", async () => {
  const { figma: file, again } = standIn({ fonts: ["Inter Regular", "Lora Italic"] });
  Object.assign(globalThis, { figma: file });
  await figma.loadFontAsync({ family: "Lora", style: "Italic" });
  const c = row(make("Component"));
  const text = Object.assign(make("Text"), { fontName: { family: "Lora", style: "Italic" }, characters: "Mine" });
  c.appendChild(text);
  const prop = c.addComponentProperty("Words", "TEXT", "Mine");
  text.componentPropertyReferences = { characters: prop };
  again();
  await figma.currentPage.loadAsync();
  const copy = c.createInstance();
  copy.setProperties({ [prop]: "Yours" });
  expect(copy.children[0].characters).toBe("Yours");
  c.editComponentProperty(prop, { defaultValue: "Theirs" });
  expect(text.characters).toBe("Theirs");
  c.insertChild(0, text);
  text.layoutSizingHorizontal = "FIXED";
  for (const [field, to] of [["fontSize", 20], ["textAutoResize", "HEIGHT"], ["characters", "No"]]) expect(() => (text[field] = to)).toThrow('Cannot write to node with unloaded font "Lora Italic"');
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const style = figma.createTextStyle();
  await text.setTextStyleIdAsync(style.id);
  expect(text.fontName).toMatchObject({ family: "Inter", style: "Regular" });
});

test("a font that can be varied says so of each of its styles, in a text and in a text style; one that can't doesn't", async () => {
  Object.assign(globalThis, { figma: standIn({ fonts: ["Inter Regular", "Inter/Semi Bold", "Inter Italic", "JetBrains Mono Bold", "Arial Bold"] }).figma });
  const says = async (family: string, style: string) => {
    await figma.loadFontAsync({ family, style });
    const [text, named] = [make("Text"), figma.createTextStyle() as Any];
    text.fontName = { family, style };
    named.fontName = { family, style };
    expect(named.fontName).toEqual(text.fontName);
    expect(text.fontName).toMatchObject({ family, style });
    return [text.fontName.variationSettings, text.fontWeight];
  };
  expect(await says("Inter", "Regular")).toEqual([{ slnt: 0, wght: 400 }, 400]);
  expect(await says("Inter", "Semi Bold")).toEqual([{ slnt: 0, wght: 600 }, 600]);
  expect(await says("Inter", "Italic")).toEqual([{ slnt: -10, wght: 400 }, 400]);
  expect(await says("JetBrains Mono", "Bold")).toEqual([{ wght: 700 }, 700]);
  expect(await says("Arial", "Bold")).toEqual([undefined, 700]);
});

test("a weight tied in a font that can't be varied is the nearest it has, the bolder of two as near, and has to be loaded first", async () => {
  Object.assign(globalThis, { figma: standIn({ fonts: ["Poppins Regular", "Poppins SemiBold", "Poppins Bold"] }).figma });
  await figma.loadFontAsync({ family: "Poppins" });
  const c = figma.variables.createVariableCollection("Type");
  const weight = figma.variables.createVariable("weight", c, "FLOAT");
  const to = (n: number) => weight.setValueForMode(c.modes[0].modeId, n);
  to(650);
  const style = figma.createTextStyle() as Any;
  style.fontName = { family: "Poppins", style: "Regular" };
  style.setBoundVariable("fontWeight", weight);
  expect(style.fontName).toEqual({ family: "Poppins", style: "Bold" });
  Object.assign(globalThis, { figma: standIn({ fonts: ["Helvetica Neue/Regular", "Helvetica Neue/Medium"] }).figma });
  await figma.loadFontAsync({ family: "Helvetica Neue", style: "Regular" });
  const [d, other] = [figma.variables.createVariableCollection("Type"), figma.createTextStyle() as Any];
  const its = figma.variables.createVariable("weight", d, "FLOAT");
  its.setValueForMode(d.modes[0].modeId, 400);
  other.fontName = { family: "Helvetica Neue", style: "Regular" };
  other.setBoundVariable("fontWeight", its);
  expect(() => its.setValueForMode(d.modes[0].modeId, 500)).toThrow('unloaded font "Helvetica Neue Medium"');
  expect(other.fontName.style).toBe("Regular");
});

test.each(["DROP_SHADOW", "INNER_SHADOW"])("a %s loses a spread of its own when anything else of it is tied, until it is given again", (type) => {
  const [ink, collection] = [colour(0, 0, 0, 0.6), figma.variables.createVariableCollection("Sizes")];
  const size = figma.variables.createVariable("size", collection, "FLOAT");
  size.setValueForMode(collection.modes[0].modeId, 3);
  const cast: Any = { type, offset: { x: 1, y: 2 }, radius: 1, spread: 4, color: { r: 0, g: 0, b: 0, a: 1 }, visible: true, blendMode: "NORMAL" };
  const tie = (e: Any, field: Any) => figma.variables.setBoundVariableForEffect(e, field, field === "color" ? ink.v : size) as Any;
  const reads = (e: Any) => {
    const f = make("Frame");
    f.effects = [e];
    return [f.effects[0].offset.x, f.effects[0].radius, f.effects[0].spread];
  };
  expect([reads(cast), reads(tie(cast, "color")), reads(tie(cast, "radius")), reads(tie(cast, "offsetX"))]).toEqual([[1, 1, 4], [1, 1, 0], [1, 3, 0], [3, 1, 0]]);
  expect([reads({ ...tie(cast, "color"), spread: 4 }), reads(tie(cast, "spread")), reads(tie(tie(cast, "color"), "spread")), reads(tie(tie(cast, "spread"), "color"))]).toEqual([[1, 1, 4], [1, 1, 3], [1, 1, 3], [1, 1, 3]]);
});

/** A part with a slot, and another part that has a copy of it. */
const shelled = () => {
  const shell = row(make("Component"), "HORIZONTAL", 4);
  shell.name = "Shell";
  shell.createSlot().name = "Body";
  const card = row(make("Component"), "HORIZONTAL", 4);
  card.name = "Card";
  const inner = shell.createInstance();
  card.appendChild(inner);
  return { shell, card, body: () => inner.children[0] };
};
const tree = (n: Any): Any => [n.type, n.name, ...(n.children?.length ? [n.children.map(tree)] : [])];

test("a part's own slot that goes into the slot of a copy is lost without a word: two plain boxes stand there, and its property holds nothing", () => {
  const { card, body } = shelled();
  const own = card.createSlot();
  own.name = "Content";
  block(own, 30, 10);
  body().appendChild(own);
  const plain = ["FRAME", "Content", [["RECTANGLE", "Rectangle"]]];
  expect(tree(body())).toEqual(["SLOT", "Body", [plain, plain]]);
  expect([own.removed, body().children.map((n: Any) => n.componentPropertyReferences), Object.keys(card.componentPropertyDefinitions).map((k) => k.split("#")[0])]).toEqual([true, [null, null], ["Content"]]);
  // In a box that goes there it is a plain box too.
  const other = shelled();
  const held = make("Frame");
  held.name = "box";
  other.card.appendChild(held);
  const slot = other.card.createSlot();
  slot.name = "Content";
  held.appendChild(slot);
  other.body().appendChild(held);
  expect(tree(other.body())).toEqual(["SLOT", "Body", [["FRAME", "box", [["FRAME", "Content"]]]]]);
});

test("what stands in a copy's slot has other ids the next time a plugin runs, with all that is written on it", () => {
  const file = standIn();
  Object.assign(globalThis, { figma: file.figma });
  const { shell } = shelled();
  const copy = shell.createInstance();
  const mine = make("Frame");
  mine.setSharedPluginData("probe", "id", mine.id);
  copy.children[0].appendChild(mine);
  expect(copy.children[0].children[0].id).toBe(mine.id);
  file.again();
  const [is, was] = [copy.children[0].children[0].id, mine.getSharedPluginData("probe", "id")];
  expect([is === was, is.startsWith(`I${copy.id};`), copy.children[0].children[0].getSharedPluginData("probe", "id")]).toEqual([false, true, was]);
});

test("a look that leaves its part is called by its part and its values, and has its words as a property of its own; back in, it has the part's again", async () => {
  const { set, looks, words } = await twoLooks(true);
  const copy = looks[1].createInstance();
  copy.setProperties({ [words]: "Mine" });
  figma.currentPage.appendChild(looks[1]);
  const its = Object.keys(looks[1].componentPropertyDefinitions);
  expect([looks[1].name, its.map((k) => k.split("#")[0]).sort(), its.includes(words)]).toEqual(["Set/Dark/One", ["Slot", "Words"], false]);
  expect([looks[1].children[0].componentPropertyReferences.characters, copy.children[0].characters, copy.componentProperties[its.find((k) => k.startsWith("Words"))!].value]).toEqual([its.find((k) => k.startsWith("Words")), "Mine", "Mine"]);
  expect(Object.keys(set.componentPropertyDefinitions)).toContain(words);
  set.appendChild(looks[1]);
  expect([looks[1].name, looks[1].children[0].componentPropertyReferences.characters, copy.children[0].characters]).toEqual(["Theme=Dark, Fill=One", words, "Mine"]);
  expect(Object.keys(set.componentPropertyDefinitions).filter((k) => k.startsWith("Words"))).toEqual([words]);
});

test("a look whose value has a slash comes back with a name the part can't be read by, until it is named again", () => {
  const looks = ["Size=1/2", "Size=1/4"].map((name) => Object.assign(make("Component"), { name }));
  const set = figma.combineAsVariants(looks, figma.currentPage) as Any;
  set.name = "Chip";
  figma.currentPage.appendChild(looks[1]);
  expect(looks[1].name).toBe("Chip/1/4");
  set.appendChild(looks[1]);
  expect(looks[1].name).toBe("Size=1, Property 2=4");
  expect(() => set.componentPropertyDefinitions).toThrow(/existing errors/);
  looks[1].name = "Size=1/4";
  expect(Object.keys(set.componentPropertyDefinitions)).toEqual(["Size"]);
});

test("words written on a text that has them from a property are the property's from then on, for every look and copy without words of its own", async () => {
  const { looks, words } = await twoLooks();
  const [own, never] = [looks[1].createInstance(), looks[1].createInstance()];
  own.setProperties({ [words]: "Own" });
  looks[0].children[0].characters = "Written";
  expect([...looks, own, never].map((n) => n.children[0].characters)).toEqual(["Written", "Written", "Own", "Written"]);
  looks[1].children[0].componentPropertyReferences = {};
  expect([own, never].map((n) => n.children[0].characters)).toEqual(["Written", "Written"]);
});

test("words cut short that are given a size keep their height to themselves, and are cut no longer once how they take their room is written, the same or not", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  for (const [fills, lines] of [[true, 1], [true, 2], [false, 1]] as const) {
    const f = make("Frame");
    f.layoutMode = "HORIZONTAL";
    f.resize(120, 40);
    const t = Object.assign(make("Text"), { characters: "Words that are a good deal too long for this box" });
    f.appendChild(t);
    const says = () => [t.textAutoResize, t.textTruncation, t.maxLines, t.layoutSizingHorizontal, t.width];
    t.textTruncation = "ENDING";
    t.maxLines = lines;
    if (fills) t.layoutSizingHorizontal = "FILL";
    else t.maxWidth = 80;
    expect(says()).toEqual(fills ? ["HEIGHT", "ENDING", lines, "FILL", 120] : ["WIDTH_AND_HEIGHT", "ENDING", 1, "HUG", 80]);
    t.resize(60, t.height);
    expect(says()).toEqual(["HEIGHT", "ENDING", lines, "FIXED", 60]);
    t.textAutoResize = fills ? "HEIGHT" : "WIDTH_AND_HEIGHT";
    expect(says()).toEqual(fills ? ["HEIGHT", "DISABLED", null, "FIXED", 60] : ["WIDTH_AND_HEIGHT", "DISABLED", null, "HUG", 80]);
    // The other way round it is taken.
    t.textTruncation = "ENDING";
    expect(says().slice(0, 3)).toEqual([fills ? "HEIGHT" : "WIDTH_AND_HEIGHT", "ENDING", 1]);
  }
});

test("a description has no space and no empty line at its ends, and one kind of line end", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const { set, looks } = await twoLooks();
  const v = figma.variables.createVariable("size", figma.variables.createVariableCollection("Sizes"), "FLOAT");
  for (const n of [set, looks[0], v, figma.createTextStyle()] as Any[]) {
    for (const [given, kept] of [["Does it. ", "Does it."], ["\n Does it.\n", "Does it."], ["One.\r\nTwo.\rThree.\t", "One.\nTwo.\nThree."], ["One. \n\n\n  Two  words.", "One. \n\n\n  Two  words."], [" ", ""]]) {
      n.description = given;
      expect(n.description).toBe(kept);
    }
  }
});

test.each([
  // As they were, given their own size, a width, another height, and both.
  ["WIDTH_AND_HEIGHT", false, ["WIDTH_AND_HEIGHT", null], ["HEIGHT", null], ["NONE", null], ["NONE", null]],
  ["WIDTH_AND_HEIGHT", true, ["WIDTH_AND_HEIGHT", 2], ["HEIGHT", 2], ["TRUNCATE", null], ["TRUNCATE", null]],
  ["HEIGHT", false, ["HEIGHT", null], ["HEIGHT", null], ["NONE", null], ["NONE", null]],
  ["HEIGHT", true, ["HEIGHT", 2], ["HEIGHT", 2], ["TRUNCATE", null], ["TRUNCATE", null]],
  ["NONE", false, ["NONE", null], ["NONE", null], ["NONE", null], ["NONE", null]],
  ["NONE", true, ["TRUNCATE", null], ["TRUNCATE", null], ["TRUNCATE", null], ["TRUNCATE", null]],
] as const)("words that are %s, cut short or not (%s), given a size: only another height takes theirs from them", async (how, cut, ...wants) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  for (const [i, [wider, taller]] of [[0, 0], [-20, 0], [0, 9], [-20, 9]].entries()) {
    const f = make("Frame");
    f.layoutMode = "HORIZONTAL";
    const t = Object.assign(make("Text"), { characters: "Some words that are long" });
    f.appendChild(t);
    t.textAutoResize = how;
    if (how !== "WIDTH_AND_HEIGHT") t.resize(80, t.height);
    if (cut) Object.assign(t, { textTruncation: "ENDING", maxLines: 2 });
    t.resize(t.width + wider, t.height + taller);
    expect([t.textAutoResize, t.maxLines, t.textTruncation]).toEqual([...(wants[i] as readonly unknown[]), cut ? "ENDING" : "DISABLED"]);
  }
});

test("words cut off and on again are one line, and those that filled a row keep their width out of it", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const f = make("Frame");
  f.layoutMode = "HORIZONTAL";
  f.resize(120, 60);
  const t = Object.assign(make("Text"), { characters: "Some words that are too long for where they are" });
  f.appendChild(t);
  t.layoutSizingHorizontal = "FILL";
  Object.assign(t, { textTruncation: "ENDING", maxLines: 2 });
  // Each line is a whole number of pixels tall.
  expect([t.width, t.height]).toEqual([120, 30]);
  t.layoutPositioning = "ABSOLUTE";
  expect([t.width, t.height, t.textAutoResize, t.maxLines]).toEqual([120, 30, "HEIGHT", 2]);
  t.textTruncation = "DISABLED";
  expect(t.maxLines).toBe(null);
  t.textTruncation = "ENDING";
  expect([t.maxLines, t.height]).toEqual([1, 15]);
});

test("what a copy's slot holds comes along to another look under new numbers: whoever still has hold of it from before has nothing", async () => {
  const { looks } = await twoLooks(true);
  const copy = looks[0].createInstance();
  const mine = make("Rectangle");
  mine.name = "Mine";
  copy.children[1].appendChild(mine);
  mine.setSharedPluginData("probe", "key", "noted");
  copy.swapComponent(looks[1]);
  const [held] = copy.children[1].children;
  expect([held.name, held.getSharedPluginData("probe", "key"), held.id.startsWith(`I${copy.id};`)]).toEqual(["Mine", "noted", true]);
  expect(mine.removed).toBe(true);
  expect(() => mine.name).toThrow(`in get_name: The node with id "${mine.id}" does not exist`);
});

test("a double a plugin makes of a look has none of its part's properties, and a plain box for its slot, in the part again too; one of a whole part has all", async () => {
  const { set, looks } = await twoLooks(true);
  const refs = (n: Any) => n.children.map((c: Any) => [c.type, Object.keys(c.componentPropertyReferences ?? {})]);
  const twin = looks[0].clone();
  const [all, none] = [[["TEXT", ["characters"]], ["SLOT", ["slotContentId"]]], [["TEXT", []], ["FRAME", []]]];
  expect([refs(twin), Object.keys(twin.componentPropertyDefinitions), refs(looks[0])]).toEqual([none, [], all]);
  twin.name = "Theme=Light, Fill=Two";
  set.appendChild(twin);
  expect(refs(twin)).toEqual(none);
  const whole = set.clone();
  expect([Object.keys(whole.componentPropertyDefinitions), refs(whole.children[0])]).toEqual([Object.keys(set.componentPropertyDefinitions), all]);
});

test("a double a person makes of a look comes right after it and keeps its properties; where one property tells the looks apart it has a name of its own, else its original's, and Figma can't read the part", async () => {
  const { set, looks, words } = await twoLooks(true);
  const twin = looks[0].double();
  expect([set.children.indexOf(twin), twin.name, twin.children[0].componentPropertyReferences, twin.children[1].type]).toEqual([1, looks[0].name, { characters: words }, "SLOT"]);
  expect(twin.children[1].componentPropertyReferences).toEqual(looks[0].children[1].componentPropertyReferences);
  expect(() => set.componentPropertyDefinitions).toThrow();
  const part = figma.combineAsVariants(["Theme=Light", "Theme=Dark"].map((name) => Object.assign(make("Component"), { name })), figma.currentPage) as Any;
  part.children[1].double();
  expect(part.children.map((c: Any) => c.name)).toEqual(["Theme=Light", "Theme=Dark", "Theme=Theme3"]);
});

test("a slot without its property is a plain box in every copy, new or not read before, and so is one put in its part's own slot", async () => {
  for (const how of ["deleted", "taken off", "put in a slot"]) {
    const { set, looks } = await twoLooks(true);
    const [look] = looks;
    const slot = look.children[1];
    const before = look.createInstance();
    if (how === "deleted") set.deleteComponentProperty(slot.componentPropertyReferences.slotContentId);
    else if (how === "taken off") slot.componentPropertyReferences = {};
    else look.createSlot().appendChild(slot);
    expect([slot.type, slot.componentPropertyReferences]).toEqual(["SLOT", {}]);
    for (const copy of [before, look.createInstance()]) expect(copy.findAll((n: Any) => n.name === slot.name).map((n: Any) => n.type)).toEqual(["FRAME"]);
  }
});

test("a row that spreads what it holds has no gap left once something in it fills", () => {
  const f = make("Frame");
  f.layoutMode = "HORIZONTAL";
  f.itemSpacing = 10;
  f.resize(200, 100);
  const [first, last] = [block(f, 30, 10), block(f, 20, 10)];
  last.layoutSizingHorizontal = "FILL";
  expect([box(first), box(last)]).toEqual([[0, 0, 30, 10], [40, 0, 160, 10]]);
  f.primaryAxisAlignItems = "SPACE_BETWEEN";
  expect([box(first), box(last), f.itemSpacing]).toEqual([[0, 0, 30, 10], [30, 0, 170, 10], 10]);
});

test("a part is as large as its looks at first; one that lays them out itself keeps to them along the row, whatever size it is given", () => {
  const looks = ["Is=One", "Is=Two"].map((name) => {
    const c = Object.assign(make("Component"), { name });
    c.resize(50, 25);
    return c;
  });
  const set = figma.combineAsVariants(looks, figma.currentPage) as Any;
  const says = () => [set.layoutMode, set.layoutSizingHorizontal, set.layoutSizingVertical, set.width, set.height];
  expect(says()).toEqual(["NONE", "FIXED", "FIXED", 50, 25]);
  set.layoutMode = "HORIZONTAL";
  expect(says()).toEqual(["HORIZONTAL", "HUG", "FIXED", 100, 25]);
  set.resizeWithoutConstraints(400, 200);
  expect(says()).toEqual(["HORIZONTAL", "HUG", "FIXED", 100, 200]);
  set.layoutSizingVertical = "HUG";
  set.resizeWithoutConstraints(400, 200);
  expect(says()).toEqual(["HORIZONTAL", "HUG", "HUG", 100, 25]);
});

test("a copy says what is noted on its part, as it is by now, but for what was noted on the copy; what was emptied there stays empty", () => {
  const c = make("Component");
  for (const key of ["one", "two"]) c.setSharedPluginData("probe", key, "the part's");
  const copy = c.createInstance();
  const says = () => [["one", "two", "three"].map((key) => copy.getSharedPluginData("probe", key)), [...copy.getSharedPluginDataKeys("probe")].sort()];
  expect(says()).toEqual([["the part's", "the part's", ""], ["one", "two"]]);
  copy.setSharedPluginData("probe", "one", "");
  expect(says()).toEqual([["", "the part's", ""], ["two"]]);
  c.setSharedPluginData("probe", "two", "the part's, later");
  c.setSharedPluginData("probe", "three", "new");
  expect(says()).toEqual([["", "the part's, later", "new"], ["three", "two"]]);
});

test("words typed in a copy go with it to another part, under its property of that name", async () => {
  const [one, other] = [await twoLooks(), await twoLooks()];
  const copy = one.looks[0].createInstance();
  copy.setProperties({ [one.words]: "Typed" });
  one.set.remove();
  expect([copy.children[0].characters, copy.componentProperties[one.words].value]).toEqual(["Typed", "Typed"]);
  copy.swapComponent(other.looks[0]);
  expect([copy.children[0].characters, copy.componentProperties[other.words].value]).toEqual(["Typed", "Typed"]);
});

test("what a copy copies lives on when it is deleted: in its part when all of that went, alone and by another name when only the look did", async () => {
  const [whole, look] = [await twoLooks(), await twoLooks()];
  const copies = [whole, look].map((s) => s.looks[0].createInstance());
  whole.set.remove();
  look.looks[0].remove();
  const mains = await Promise.all(copies.map((c) => c.getMainComponentAsync()));
  expect(mains.map((m) => [m.name, m.removed, m.parent?.type ?? null])).toEqual([["Theme=Light, Fill=One", false, "COMPONENT_SET"], ["Set/Light/One", false, null]]);
  expect(copies.map((c) => Object.keys(c.componentProperties).find((k) => k.startsWith("Words#")) === (c === copies[0] ? whole : look).words)).toEqual([true, false]);
});

test("a double of a copy holds what the copy's slots do, known at once by the double and the slot", async () => {
  const { looks } = await twoLooks(true);
  const copy = looks[0].createInstance();
  const mine = make("Rectangle");
  mine.name = "Mine";
  copy.children[1].appendChild(mine);
  const double = copy.clone();
  const [held] = double.children[1].children;
  expect([held.name, held.id.startsWith(`I${double.id};${copy.children[1].id.split(";").at(-1)};`), copy.children[1].children[0].id === mine.id]).toEqual(["Mine", true, true]);
  double.children[1].children[0].name = "Theirs";
  expect([copy.children[1].children[0].name, double.children[1].children[0].name]).toEqual(["Mine", "Theirs"]);
});

/** A file with a font that can be varied, Inter, and one that can't, Poppins, all loaded, and a variable for a family and a weight. */
const varied = async () => {
  Object.assign(globalThis, { figma: standIn({ fonts: ["Inter Regular", "Inter/Semi Bold", "Inter Bold", "Poppins Regular"], axes: { Inter: ["slnt", "wght"] } }).figma });
  await figma.loadFontAsync({ family: "Inter" });
  await figma.loadFontAsync({ family: "Poppins" });
  const c = figma.variables.createVariableCollection("Type");
  const variable = (name: string, type: "STRING" | "FLOAT", value: string | number) => {
    const v = figma.variables.createVariable(name, c, type);
    const set = (to: string | number) => v.setValueForMode(c.modes[0].modeId, to);
    set(value);
    return { v, set };
  };
  return { family: variable("font", "STRING", "Inter"), weight: variable("weight", "FLOAT", 650), style: figma.createTextStyle() as Any };
};

test("a font says its styles, and which ways it can be varied: none for one that can't, an error for one that isn't there", async () => {
  await varied();
  expect((await figma.listAvailableFontsAsync()).map((f) => f.fontName)).toContainEqual({ family: "Inter", style: "Semi Bold" });
  expect([figma.getFontFamilyVariationAxes("Inter"), figma.getFontFamilyVariationAxes("Poppins")]).toEqual([["slnt", "wght"], null]);
  expect(() => figma.getFontFamilyVariationAxes("Lost Sans")).toThrow('in getFontFamilyVariationAxes: Font family "Lost Sans" is not available. Check that you are using the correct family name.');
  await expect(figma.loadFontAsync({ family: "Lost Sans" })).rejects.toThrow('Cannot load font family "Lost Sans": family is not available.');
  await expect(figma.loadFontAsync({ family: "Lost Sans", style: "Regular" })).rejects.toThrow('The font "Lost Sans Regular" could not be loaded');
});

test("a weight between two styles is taken by a font that can be varied, and refused by one that can't", async () => {
  const { style } = await varied();
  style.fontName = { family: "Inter", style: "Regular", variationSettings: { wght: 650 } };
  expect(style.fontName).toEqual({ family: "Inter", style: "Regular", variationSettings: { slnt: 0, wght: 650 } });
  expect(() => (style.fontName = { family: "Poppins", style: "Regular", variationSettings: { wght: 650 } })).toThrow('in set_fontName: "wght" is not a valid variation setting. Font "Poppins" has no variation axes.');
});

test("a style whose family is tied has its style's own weight again; a weight tied stays, in the family tied before or after", async () => {
  const { family, weight, style } = await varied();
  style.fontName = { family: "Inter", style: "Regular", variationSettings: { wght: 650 } };
  style.setBoundVariable("fontFamily", family.v);
  expect(style.fontName.variationSettings.wght).toBe(400);
  style.setBoundVariable("fontWeight", weight.v);
  expect(style.fontName).toMatchObject({ style: "Regular", variationSettings: { wght: 650 } });
  style.setBoundVariable("fontFamily", family.v);
  expect(style.fontName.variationSettings.wght).toBe(650);
  weight.set(600);
  expect(style.fontName).toMatchObject({ style: "Semi Bold", variationSettings: { wght: 600 } });
  weight.set(550);
  expect(style.fontName).toMatchObject({ style: "Semi Bold", variationSettings: { wght: 550 } });
  style.fontName = { family: "Inter", style: "Bold" };
  expect([style.fontName.variationSettings.wght, Object.keys(style.boundVariables)]).toEqual([700, ["fontFamily"]]);
});

// The round of 25 December 2026, evening: what a run of the whole plugin in Figma showed to be otherwise than was taken here.
const LINE = { type: "SOLID", color: { r: 0, g: 0, b: 0 } };
const SIDES = ["Top", "Right", "Bottom", "Left"].map((side) => `stroke${side}Weight`);
/** A variable that holds a number. */
const numbered = (value: number) => {
  const c = figma.variables.createVariableCollection("Numbers");
  const v = figma.variables.createVariable("n", c, "FLOAT");
  v.setValueForMode(c.modes[0].modeId, value);
  return v;
};

test.each(["Frame", "Component", "Rectangle"] as const)("a line on a %s: the first side given a width leaves the others with none, unless they were given one", (kind) => {
  const lined = () => Object.assign(make(kind), { strokes: [LINE] });
  const sides = (n: Any) => SIDES.map((s) => n[s]);
  const n = lined();
  expect([...sides(n), n.strokeWeight]).toEqual([1, 1, 1, 1, 1]);
  n.strokeRightWeight = 0;
  expect([...sides(n), n.strokeWeight]).toEqual([0, 0, 0, 0, 0]);
  n.strokeTopWeight = 1;
  expect(sides(n)).toEqual([1, 0, 0, 0]);
  expect(typeof n.strokeWeight).toBe("symbol");
  n.strokeWeight = 3;
  n.strokeBottomWeight = 0;
  expect(sides(n)).toEqual([3, 3, 0, 3]);
  // Given as it is, the one width counts as given.
  const given = lined();
  given.strokeWeight = 1;
  given.strokeRightWeight = 0;
  expect(sides(given)).toEqual([1, 0, 1, 1]);
  const tied = lined();
  tied.setBoundVariable("strokeTopWeight", numbered(2));
  expect([sides(tied), sides(tied.clone())]).toEqual([[2, 0, 0, 0], [2, 0, 0, 0]]);
  tied.setBoundVariable("strokeBottomWeight", numbered(2));
  expect(sides(tied)).toEqual([2, 0, 2, 0]);
  const whole = lined();
  whole.setBoundVariable("strokeWeight", numbered(2));
  whole.strokeRightWeight = 0;
  expect([sides(whole), Object.keys(whole.boundVariables).sort()]).toEqual([[2, 0, 2, 2], ["strokeBottomWeight", "strokeLeftWeight", "strokeTopWeight"]]);
});

test.each(["paddingLeft", "itemSpacing", "topLeftRadius", "strokeTopWeight", "minWidth", "maxHeight", "opacity"])("%s: what is tied stays so when it is given what it has, not when it is given another number", (field) => {
  const tied = () => {
    const n = make("Frame");
    n.layoutMode = "HORIZONTAL";
    n.setBoundVariable(field, numbered(8));
    return n;
  };
  const [as, other, none] = [tied(), tied(), tied()];
  const has = as[field];
  as[field] = has;
  other[field] = 0.5;
  none.setBoundVariable(field, null);
  expect([as, other, none].map((n) => [n[field], Boolean(n.boundVariables[field])])).toEqual([[has, true], [0.5, false], [has, false]]);
});

/** A text style, or words in none, whose every field is tied. */
const allTied = async (what: "style" | "words") => {
  Object.assign(globalThis, { figma: standIn({ fonts: ["Inter Regular", "Inter Bold", "JetBrains Mono Regular"] }).figma });
  for (const family of ["Inter", "JetBrains Mono"]) await figma.loadFontAsync({ family });
  const c = figma.variables.createVariableCollection("Type");
  const it = what === "style" ? (figma.createTextStyle() as Any) : Object.assign(make("Text"), { characters: "Words" });
  for (const [field, value] of Object.entries({ fontFamily: "Inter", fontWeight: 400, fontSize: 16, lineHeight: 24, letterSpacing: 1 })) {
    const v = figma.variables.createVariable(field, c, typeof value === "string" ? "STRING" : "FLOAT");
    v.setValueForMode(c.modes[0].modeId, value);
    it.setBoundVariable(field, v);
  }
  return it;
};
const ALL = ["fontFamily", "fontSize", "fontWeight", "letterSpacing", "lineHeight"];

test.each<["style" | "words", string, Any, string[]]>((["style", "words"] as const).flatMap((what) => [
  [what, "fontSize", 16, ["fontSize"]], [what, "fontSize", 18, ["fontSize"]], [what, "lineHeight", { unit: "PIXELS", value: 24 }, ["lineHeight"]], [what, "letterSpacing", { unit: "PIXELS", value: 1 }, ["letterSpacing"]],
  [what, "fontName", { family: "Inter", style: "Regular" }, []], [what, "fontName", { family: "Inter", style: "Bold" }, ["fontWeight"]], [what, "fontName", { family: "JetBrains Mono", style: "Regular" }, ["fontFamily"]],
]))("%s all tied, %s given %j: what is tied no longer is %j", async (what, field, value, loose) => {
  const it = await allTied(what);
  it[field] = value;
  expect(Object.keys(it.boundVariables).sort()).toEqual(ALL.filter((f) => !loose.includes(f)));
  expect(it[field]).toMatchObject(typeof value === "object" ? value : {});
  expect([it.fontSize, it.lineHeight, it.letterSpacing]).toEqual([field === "fontSize" ? value : 16, { unit: "PIXELS", value: 24 }, { unit: "PIXELS", value: 1 }]);
});

test.each(["style", "words"] as const)("%s: what is untied keeps what its variable gave it", async (what) => {
  const it = await allTied(what);
  for (const field of ALL) it.setBoundVariable(field, null);
  expect(it.boundVariables).toEqual({});
  expect([it.fontName, it.fontSize, it.lineHeight, it.letterSpacing]).toEqual([{ family: "Inter", style: "Regular", variationSettings: { slnt: 0, wght: 400 } }, 16, { unit: "PIXELS", value: 24 }, { unit: "PIXELS", value: 1 }]);
});

test("capitals: words given any leave their text style, and words given a style lose theirs, and a line under them", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const style = figma.createTextStyle();
  style.fontSize = 18;
  style.setBoundVariable("fontSize", numbered(16));
  const words = async () => {
    const t = Object.assign(make("Text"), { characters: "Words" });
    await t.setTextStyleIdAsync(style.id);
    return t;
  };
  const says = (t: Any) => [t.textStyleId === style.id, t.textCase, t.fontSize, Object.keys(t.boundVariables)];
  const [as, upper, lined] = [await words(), await words(), await words()];
  as.textCase = "ORIGINAL";
  expect(says(as)).toEqual([false, "ORIGINAL", 16, ["fontSize"]]);
  upper.textCase = "UPPER";
  expect(says(upper)).toEqual([false, "UPPER", 16, ["fontSize"]]);
  upper.textDecoration = "UNDERLINE";
  await upper.setTextStyleIdAsync(style.id);
  expect([...says(upper), upper.textDecoration]).toEqual([true, "ORIGINAL", 16, ["fontSize"], "NONE"]);
  lined.textDecoration = "UNDERLINE";
  expect([...says(lined), lined.textDecoration]).toEqual([true, "ORIGINAL", 16, ["fontSize"], "UNDERLINE"]);
  // The style's own case is all its words'.
  style.textCase = "UPPER";
  expect(says(lined)).toEqual([true, "UPPER", 16, ["fontSize"]]);
});

test.each<["HORIZONTAL" | "VERTICAL", "Frame" | "Rectangle" | "Text", unknown[], unknown[], unknown[]]>([
  ["HORIZONTAL", "Frame", ["FILL", "FIXED", 300, 1, "INHERIT"], ["FIXED", "FIXED", 300, 1, "INHERIT"], ["FILL", "FIXED", 300, 1, "INHERIT"]],
  ["VERTICAL", "Frame", ["FILL", "FIXED", 300, 0, "STRETCH"], ["FIXED", "FIXED", 300, 0, "STRETCH"], ["FILL", "FIXED", 300, 0, "STRETCH"]],
  ["HORIZONTAL", "Rectangle", ["FILL", "FIXED", 300, 1, "INHERIT"], ["FIXED", "FIXED", 300, 1, "INHERIT"], ["FILL", "FIXED", 300, 1, "INHERIT"]],
  ["VERTICAL", "Text", ["FILL", "HUG", 300, 0, "STRETCH"], ["FIXED", "FIXED", 300, 0, "STRETCH"], ["FILL", "HUG", 300, 0, "STRETCH"]],
])("in a %s row, a %s that fills it says that it has a size of its own while it is hidden", async (layoutMode, kind, before, hidden, shown) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const up = Object.assign(make("Frame"), { layoutMode });
  up.resize(300, 200);
  const n = make(kind);
  if (kind === "Text") n.characters = "Words";
  up.appendChild(n);
  n.layoutSizingHorizontal = "FILL";
  const says = () => [n.layoutSizingHorizontal, n.layoutSizingVertical, n.width, n.layoutGrow, n.layoutAlign];
  expect(says()).toEqual(before);
  n.visible = false;
  expect(says()).toEqual(hidden);
  n.visible = true;
  expect(says()).toEqual(shown);
  // Made to fill while it is hidden, it does once it is shown. Words have their height to themselves from then on.
  const other = make(kind);
  if (kind === "Text") other.characters = "Words";
  up.appendChild(other);
  other.visible = false;
  const [width] = [other.width];
  other.layoutSizingHorizontal = "FILL";
  expect([other.layoutSizingHorizontal, other.width, other.layoutGrow, other.layoutAlign]).toEqual(["FIXED", width, ...hidden.slice(3)]);
  n.remove();
  other.visible = true;
  expect([other.layoutSizingHorizontal, other.layoutSizingVertical, other.width]).toEqual(["FILL", "FIXED", 300]);
});

test("a hidden box says that it is as big as what it holds, hidden words don't, and what is in a hidden box says all as ever", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const top = Object.assign(make("Frame"), { layoutMode: "VERTICAL" });
  top.resize(400, 300);
  const inner = row(make("Frame"));
  top.appendChild(inner);
  inner.layoutSizingHorizontal = "FILL";
  const [words, box] = [Object.assign(make("Text"), { characters: "Words" }), row(make("Frame"))];
  inner.appendChild(words);
  inner.appendChild(box);
  const says = (n: Any) => [n.layoutSizingHorizontal, n.layoutSizingVertical];
  inner.visible = false;
  expect([says(inner), says(words), says(box)]).toEqual([["FIXED", "HUG"], ["HUG", "HUG"], ["HUG", "HUG"]]);
  words.visible = box.visible = false;
  expect([says(words), words.textAutoResize, says(box)]).toEqual([["FIXED", "FIXED"], "WIDTH_AND_HEIGHT", ["HUG", "HUG"]]);
});

test.each<["Frame" | "Component", "HORIZONTAL" | "VERTICAL", string[]]>([
  ["Frame", "HORIZONTAL", ["HUG", "FIXED"]], ["Frame", "VERTICAL", ["FIXED", "HUG"]], ["Component", "HORIZONTAL", ["HUG", "FIXED"]], ["Component", "VERTICAL", ["FIXED", "HUG"]],
])("a %s that becomes a %s row is as big as what it holds along it, and keeps its size across", (kind, layoutMode, sizes) => {
  const n = Object.assign(make(kind), { layoutMode });
  expect([n.layoutSizingHorizontal, n.layoutSizingVertical]).toEqual(sizes);
  block(n, 30, 20);
  expect([n.width, n.height]).toEqual(layoutMode === "HORIZONTAL" ? [30, 100] : [100, 20]);
});

test("an empty box that filled its row keeps the size it had there once it is as big as what it holds", () => {
  const up = Object.assign(make("Frame"), { layoutMode: "HORIZONTAL" });
  up.resize(300, 100);
  const n = row(make("Frame"));
  up.appendChild(n);
  n.layoutSizingHorizontal = "FILL";
  n.layoutSizingHorizontal = "HUG";
  expect([n.width, n.layoutSizingHorizontal]).toEqual([300, "HUG"]);
});

// Later that evening: what fills its row, across or down, and is then told something else. It remembers that it does until it
// is told to be fixed or to hug, or, while it is shown in its row, is given another size that way. Each step's sizes, the ways
// it fills by the older names, and how its words resize.
const FILLING: Record<string, (n: Any) => void> = {
  FILL: (n) => void (n.layoutSizingHorizontal = "FILL"), FIXED: (n) => void (n.layoutSizingHorizontal = "FIXED"), HUG: (n) => void (n.layoutSizingHorizontal = "HUG"),
  "FIXED down": (n) => void (n.layoutSizingVertical = "FIXED"), "HUG down": (n) => void (n.layoutSizingVertical = "HUG"),
  WIDTH_AND_HEIGHT: (n) => void (n.textAutoResize = "WIDTH_AND_HEIGHT"), HEIGHT: (n) => void (n.textAutoResize = "HEIGHT"),
  out: (n) => void (n.layoutPositioning = "ABSOLUTE"), back: (n) => void (n.layoutPositioning = "AUTO"), shown: (n) => void (n.visible = true),
  turned: (n) => void (n.parent.layoutMode = n.parent.layoutMode === "HORIZONTAL" ? "VERTICAL" : "HORIZONTAL"),
  "120 wide": (n) => n.resize(120, n.height), "40 high": (n) => n.resize(n.width, 40),
};
describe.each(["HORIZONTAL", "VERTICAL"] as const)("in a %s row", (layoutMode) => {
  test.each<[string, string, string]>([
    ["words, across", "HUG", "FILL HUG across HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "FIXED, WIDTH_AND_HEIGHT", "FILL HUG across HEIGHT | FIXED HUG HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "WIDTH_AND_HEIGHT, HUG", "FILL HUG across HEIGHT | FILL HUG across HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "WIDTH_AND_HEIGHT, FIXED, WIDTH_AND_HEIGHT", "FILL HUG across HEIGHT | FILL HUG across HEIGHT | FIXED HUG HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "out, WIDTH_AND_HEIGHT, back", "FILL HUG across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED across WIDTH_AND_HEIGHT | FILL HUG across HEIGHT"],
    ["words, across", "out, FIXED, WIDTH_AND_HEIGHT, back", "FILL HUG across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "out, HUG, back", "FILL HUG across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "turned, HEIGHT", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED FILL down NONE"],
    ["words, across", "turned, HEIGHT, FILL, HEIGHT", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED FILL down NONE | FILL FILL across down NONE | FILL FILL across down NONE"],
    ["words, across", "turned, HUG down", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED HUG HEIGHT"],
    ["words, across", "turned, FIXED down, HEIGHT", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED FIXED NONE | FIXED HUG HEIGHT"],
    ["words, across", "turned, WIDTH_AND_HEIGHT", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED FILL down NONE"],
    ["words, across", "turned, FIXED down, WIDTH_AND_HEIGHT", "FILL HUG across HEIGHT | FIXED FILL down NONE | FIXED FIXED NONE | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across", "120 wide", "FILL HUG across HEIGHT | FIXED HUG HEIGHT"],
    ["words, down", "HEIGHT", "FIXED FILL down NONE | FIXED FILL down NONE"],
    ["words, down", "HUG down", "FIXED FILL down NONE | FIXED HUG HEIGHT"],
    ["words, down", "WIDTH_AND_HEIGHT", "FIXED FILL down NONE | FIXED FILL down NONE"],
    ["words, down", "FIXED down, WIDTH_AND_HEIGHT", "FIXED FILL down NONE | FIXED FIXED NONE | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, down", "FIXED down, HEIGHT", "FIXED FILL down NONE | FIXED FIXED NONE | FIXED HUG HEIGHT"],
    ["words, down", "turned, HEIGHT", "FIXED FILL down NONE | FILL FIXED across NONE | FILL HUG across HEIGHT"],
    ["a box, across", "120 wide", "FILL FIXED across 300x100 | FIXED FIXED 120x100"],
    ["a box, across", "40 high", "FILL FIXED across 300x100 | FILL FIXED across 300x40"],
    ["a box, across", "FIXED, 120 wide", "FILL FIXED across 300x100 | FIXED FIXED 300x100 | FIXED FIXED 120x100"],
    ["a box, across", "out, 120 wide, back", "FILL FIXED across 300x100 | FIXED FIXED across 300x100 | FIXED FIXED across 120x100 | FILL FIXED across 300x100"],
    ["a box, across", "out, FIXED, back", "FILL FIXED across 300x100 | FIXED FIXED across 300x100 | FIXED FIXED 300x100 | FIXED FIXED 300x100"],
    ["a box, down", "120 wide", "FIXED FILL down 100x200 | FIXED FILL down 120x200"],
    ["a box, down", "40 high", "FIXED FILL down 100x200 | FIXED FIXED 100x40"],
    ["words, across and hidden", "HUG, shown", "FIXED FIXED across HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "FIXED, WIDTH_AND_HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "WIDTH_AND_HEIGHT, HUG, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across WIDTH_AND_HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "WIDTH_AND_HEIGHT, FIXED, WIDTH_AND_HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across WIDTH_AND_HEIGHT | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "out, WIDTH_AND_HEIGHT, back, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED across WIDTH_AND_HEIGHT | FIXED FIXED across WIDTH_AND_HEIGHT | FILL HUG across HEIGHT"],
    ["words, across and hidden", "out, FIXED, WIDTH_AND_HEIGHT, back, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "out, HUG, back, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "turned, HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED down HEIGHT | FIXED FILL down NONE"],
    ["words, across and hidden", "turned, HEIGHT, FILL, HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED across down NONE | FIXED FIXED across down HEIGHT | FILL FILL across down NONE"],
    ["words, across and hidden", "turned, HUG down, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED HEIGHT | FIXED HUG HEIGHT"],
    ["words, across and hidden", "turned, FIXED down, HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED NONE | FIXED FIXED HEIGHT | FIXED HUG HEIGHT"],
    ["words, across and hidden", "turned, WIDTH_AND_HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED down WIDTH_AND_HEIGHT | FIXED FILL down NONE"],
    ["words, across and hidden", "turned, FIXED down, WIDTH_AND_HEIGHT, shown", "FIXED FIXED across HEIGHT | FIXED FIXED down HEIGHT | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, across and hidden", "120 wide, shown", "FIXED FIXED across HEIGHT | FIXED FIXED across HEIGHT | FILL HUG across HEIGHT"],
    ["words, down and hidden", "HEIGHT, shown", "FIXED FIXED down NONE | FIXED FIXED down HEIGHT | FIXED FILL down NONE"],
    ["words, down and hidden", "HUG down, shown", "FIXED FIXED down NONE | FIXED FIXED HEIGHT | FIXED HUG HEIGHT"],
    ["words, down and hidden", "WIDTH_AND_HEIGHT, shown", "FIXED FIXED down NONE | FIXED FIXED down WIDTH_AND_HEIGHT | FIXED FILL down NONE"],
    ["words, down and hidden", "FIXED down, WIDTH_AND_HEIGHT, shown", "FIXED FIXED down NONE | FIXED FIXED NONE | FIXED FIXED WIDTH_AND_HEIGHT | HUG HUG WIDTH_AND_HEIGHT"],
    ["words, down and hidden", "FIXED down, HEIGHT, shown", "FIXED FIXED down NONE | FIXED FIXED NONE | FIXED FIXED HEIGHT | FIXED HUG HEIGHT"],
    ["words, down and hidden", "turned, HEIGHT, shown", "FIXED FIXED down NONE | FIXED FIXED across NONE | FIXED FIXED across HEIGHT | FILL HUG across HEIGHT"],
    ["a box, across and hidden", "120 wide, shown", "FIXED FIXED across 300x100 | FIXED FIXED across 120x100 | FILL FIXED across 300x100"],
    ["a box, across and hidden", "40 high, shown", "FIXED FIXED across 300x100 | FIXED FIXED across 300x40 | FILL FIXED across 300x40"],
    ["a box, across and hidden", "FIXED, 120 wide, shown", "FIXED FIXED across 300x100 | FIXED FIXED 300x100 | FIXED FIXED 120x100 | FIXED FIXED 120x100"],
    ["a box, across and hidden", "out, 120 wide, back, shown", "FIXED FIXED across 300x100 | FIXED FIXED across 300x100 | FIXED FIXED across 120x100 | FIXED FIXED across 120x100 | FILL FIXED across 300x100"],
    ["a box, across and hidden", "out, FIXED, back, shown", "FIXED FIXED across 300x100 | FIXED FIXED across 300x100 | FIXED FIXED 300x100 | FIXED FIXED 300x100 | FIXED FIXED 300x100"],
    ["a box, down and hidden", "120 wide, shown", "FIXED FIXED down 100x200 | FIXED FIXED down 120x200 | FIXED FILL down 120x200"],
    ["a box, down and hidden", "40 high, shown", "FIXED FIXED down 100x200 | FIXED FIXED down 100x40 | FIXED FILL down 100x200"],
  ])("%s, then %s", async (what, steps, said) => {
    await figma.loadFontAsync({ family: "Inter", style: "Regular" });
    const up = Object.assign(make("Frame"), { layoutMode });
    up.resize(300, 200);
    const n = make(what.startsWith("words") ? "Text" : "Frame");
    if (n.type === "TEXT") n.characters = "Some words that break into lines once there is no room for all of them on one";
    up.appendChild(n);
    n[what.includes("across") ? "layoutSizingHorizontal" : "layoutSizingVertical"] = "FILL";
    if (what.includes("hidden")) n.visible = false;
    const says = () => {
      const [along, over] = [n.layoutGrow === 1, n.layoutAlign === "STRETCH"];
      const [across, down] = up.layoutMode === "HORIZONTAL" ? [along, over] : [over, along];
      return [n.layoutSizingHorizontal, n.layoutSizingVertical, across && "across", down && "down", n.type === "TEXT" ? n.textAutoResize : `${n.width}x${n.height}`].filter(Boolean).join(" ");
    };
    expect([says(), ...steps.split(", ").map((step) => (FILLING[step](n), says()))].join(" | ")).toBe(said);
  });
});

test("a line whose sides are all tied is untied by one width for all of them, even the one it has", () => {
  const n = Object.assign(make("Frame"), { strokes: [LINE] });
  n.setBoundVariable("strokeWeight", numbered(2));
  n.strokeWeight = 2;
  expect([...SIDES.map((s) => n[s]), n.boundVariables.strokeTopWeight]).toEqual([2, 2, 2, 2, undefined]);
});

test("a layer whose showing is a property's is hidden while that is off, in the part and in its copies", () => {
  const part = make("Component");
  const n = block(row(part), 30, 20);
  const id = part.addComponentProperty("Shown", "BOOLEAN", true);
  n.componentPropertyReferences = { visible: id };
  part.editComponentProperty(id, { defaultValue: false });
  const copy = part.createInstance();
  expect([n.visible, copy.children[0].visible]).toEqual([false, false]);
  copy.setProperties({ [id]: true });
  expect([n.visible, copy.children[0].visible]).toEqual([false, true]);
});

// And later still. As soon as a copy is given a size of its own, one way or the other, it is as large as it is then, both ways
// and for good, but for the ways it hugs and for what its part ties. A box that is told to hug or to fill lets go of that size's
// tie; words that hug keep it, and are as wide as it says again once its value changes. After each step: how it resizes, how
// large it is, and which of the two variables a size of it is tied to.
const asPart = (way: "layoutSizingHorizontal" | "layoutSizingVertical") => (n: Any, { part }: Any) => {
  if (part[way] === "FIXED") n.resize(way === "layoutSizingHorizontal" ? part.width : n.width, way === "layoutSizingVertical" ? part.height : n.height);
  n[way] = part[way];
};
const SIZING: Record<string, (n: Any, by: Any) => void> = {
  ...FILLING, "FILL down": (n) => void (n.layoutSizingVertical = "FILL"), hidden: (n) => void (n.visible = false),
  "140 wide": (n) => n.resize(140, n.height), "77 high": (n) => n.resize(n.width, 77), "as it is": (n) => n.resize(n.width, n.height),
  "as its part": asPart("layoutSizingHorizontal"), "as its part down": asPart("layoutSizingVertical"),
  "part 90 wide": (_, { part }) => part.resize(90, part.height), "part 50 high": (_, { part }) => part.resize(part.width, 50), "part 30 high": (_, { part }) => part.resize(part.width, 30),
  "part hugs": (_, { part }) => void (part.layoutSizingHorizontal = "HUG"), "part hugs down": (_, { part }) => void (part.layoutSizingVertical = "HUG"),
  "part holds 40x40": (_, { part }) => part.children[0].resize(40, 40),
  "part tied to the other": (_, { part, field, other }) => part.setBoundVariable(field, other), "part untied": (_, { part, field }) => part.setBoundVariable(field, null),
  "tied by itself": (n, { field, size }) => n.setBoundVariable(field, size), "tied to the other by itself": (n, { field, other }) => n.setBoundVariable(field, other),
  "untied by itself": (n, { field }) => n.setBoundVariable(field, null), untied: (n, { field }) => n.setBoundVariable(field, null),
  "the variable 90": (_, { size }) => size.setValueForMode(Object.keys(size.valuesByMode)[0], 90),
  "other look": (n, { look }) => n.swapComponent(look), "look back": (n, { part }) => n.swapComponent(part),
  "no layout": (n) => void (n.layoutMode = "NONE"), "a row again": (n) => void (n.layoutMode = "HORIZONTAL"),
};
/** All that is said of a thing at first, and after each step. */
const after = (n: Any, steps: string, by: object, says: () => string) => [says(), ...steps.split(", ").map((step) => (SIZING[step](n, by), says()))].join(" | ");
/** A row of 300 by 200, whatever it holds. */
const wideRow = (layoutMode = "HORIZONTAL") => {
  const up = Object.assign(make("Frame"), { layoutMode });
  up.resize(300, 200);
  return up;
};
/** A box, or a part, round a block of 20 by 20. */
const round = (kind: "Frame" | "Component", width = 100, height = 100) => {
  const n = Object.assign(make(kind), { layoutMode: "HORIZONTAL" });
  block(n, 20, 20);
  n.resize(width, height);
  return n;
};

test.each<[string, string, string]>([
  ["HUG HUG", "part 50 high, part 90 wide, part 30 high", "HUG HUG 20x20 | HUG FIXED 20x50 | FIXED FIXED 90x50 | FIXED FIXED 90x30"],
  ["HUG HUG", "140 wide, part 50 high, part 90 wide, part 30 high, part holds 40x40", "HUG HUG 20x20 | FIXED HUG 140x20 | FIXED FIXED 140x20 | FIXED FIXED 140x20 | FIXED FIXED 140x20 | FIXED FIXED 140x20"],
  ["HUG HUG", "as it is, part 50 high, part 90 wide", "HUG HUG 20x20 | HUG HUG 20x20 | HUG FIXED 20x50 | FIXED FIXED 90x50"],
  ["HUG HUG", "FILL, as its part, part 50 high, part 90 wide, part 30 high, part hugs, part hugs down", "HUG HUG 20x20 | FILL HUG 300x20 | HUG HUG 20x20 | HUG FIXED 20x20 | HUG FIXED 20x20 | HUG FIXED 20x20 | HUG FIXED 20x20 | HUG HUG 20x20"],
  ["HUG HUG", "77 high, as its part down, part 90 wide, part 50 high", "HUG HUG 20x20 | HUG FIXED 20x77 | HUG HUG 20x20 | FIXED HUG 20x20 | FIXED HUG 20x20"],
  ["HUG HUG", "other look, part 50 high, look back", "HUG HUG 20x20 | FIXED FIXED 70x35 | FIXED FIXED 70x35 | HUG FIXED 20x50"],
  ["HUG HUG", "hidden, 140 wide, part 50 high, shown, as its part", "HUG HUG 20x20 | HUG HUG 20x20 | FIXED HUG 140x20 | FIXED FIXED 140x20 | FIXED FIXED 140x20 | HUG FIXED 20x20"],
  ["FIXED HUG", "FILL, part 50 high, part 90 wide, as its part, part 30 high", "FIXED HUG 60x20 | FILL HUG 300x20 | FILL FIXED 300x20 | FILL FIXED 300x20 | FIXED FIXED 90x20 | FIXED FIXED 90x20"],
  ["FIXED FIXED", "FILL, other look, as its part, look back, part 50 high", "FIXED FIXED 60x24 | FILL FIXED 300x24 | FILL FIXED 300x24 | FIXED FIXED 60x24 | FIXED FIXED 60x24 | FIXED FIXED 60x24"],
  ["HUG tied", "FILL, the variable 90, part tied to the other, part untied, part 50 high", "HUG FIXED 20x60 size | FILL FIXED 300x60 size | FILL FIXED 300x90 size | FILL FIXED 300x70 other | FILL FIXED 300x60 | FILL FIXED 300x60"],
  ["HUG tied", "FILL down, the variable 90, as its part down, part tied to the other", "HUG FIXED 20x60 size | HUG FILL 20x200 | HUG FILL 20x200 | HUG FIXED 20x90 | HUG FIXED 20x90"],
  ["HUG tied", "FILL, as its part, tied by itself, the variable 90, part tied to the other, tied to the other by itself, part untied, untied by itself, part 50 high", "HUG FIXED 20x60 size | FILL FIXED 300x60 size | HUG FIXED 20x60 size | HUG FIXED 20x60 size | HUG FIXED 20x90 size | HUG FIXED 20x70 other | HUG FIXED 20x70 other | HUG FIXED 20x60 | HUG FIXED 20x60 | HUG FIXED 20x60"],
  ["HUG tied, in a set", "FILL, other look, look back, the variable 90", "HUG FIXED 20x60 size | FILL FIXED 300x60 size | FILL FIXED 300x70 other | FILL FIXED 300x60 size | FILL FIXED 300x90 size"],
  ["HUG tied, in a set", "140 wide, other look, the variable 90", "HUG FIXED 20x60 size | FIXED FIXED 140x60 size | FIXED FIXED 140x70 other | FIXED FIXED 140x70 other"],
  ["FIXED tied", "FILL, other look, look back, the variable 90", "FIXED FIXED 50x60 size | FILL FIXED 300x60 size | FILL FIXED 300x70 other | FILL FIXED 300x60 size | FILL FIXED 300x90 size"],
  ["tied HUG, in a set", "140 wide, other look, the variable 90", "FIXED HUG 60x20 size | FIXED HUG 140x20 | FIXED HUG 70x20 | FIXED HUG 70x20"],
])("a copy in a row, of a part that is %s: %s", (of, steps, said) => {
  const [across, down] = of.split(/,? /);
  const [size, other] = [numbered(60), numbered(70)];
  const field = across === "tied" ? "width" : "height";
  const looking = (v: Any, width: number, height: number, ...ways: string[]) => {
    const c = round("Component", width, height);
    [c.layoutSizingHorizontal, c.layoutSizingVertical] = ways.map((w) => (w === "tied" ? "FIXED" : w));
    if (ways.includes("tied")) c.setBoundVariable(field, v);
    return c;
  };
  const ties = of.includes("tied");
  const part = looking(size, ties ? 50 : 60, 24, across, down);
  const look = ties ? looking(other, 50, 24, across, down) : looking(other, 70, 35, "FIXED", "FIXED");
  if (of.endsWith("in a set")) {
    Object.assign(part, { name: "Kind=A" });
    Object.assign(look, { name: "Kind=B" });
    figma.combineAsVariants([part, look], figma.currentPage);
  }
  const n = part.createInstance() as Any;
  wideRow().appendChild(n);
  const tie = () => ({ [size.id]: " size", [other.id]: " other" })[n.boundVariables?.[field]?.id] ?? "";
  expect(after(n, steps, { part, look, size, other, field }, () => `${n.layoutSizingHorizontal} ${n.layoutSizingVertical} ${n.width}x${n.height}${tie()}`)).toBe(said);
});

test.each<["a box" | "words", "width" | "height", string, string]>([
  ["a box", "width", "HUG, the variable 90, FIXED", "FIXED FIXED 60 tied | HUG FIXED 20 | HUG FIXED 20 | FIXED FIXED 20"],
  ["a box", "width", "FILL, the variable 90, FIXED", "FIXED FIXED 60 tied | FILL FIXED 300 | FILL FIXED 300 | FIXED FIXED 300"],
  ["a box", "width", "no layout, the variable 90, a row again, HUG", "FIXED FIXED 60 tied | FIXED FIXED 60 tied | FIXED FIXED 90 tied | FIXED FIXED 90 tied | HUG FIXED 20"],
  ["a box", "width", "hidden, HUG, the variable 90, FIXED, shown", "FIXED FIXED 60 tied | FIXED FIXED 60 tied | HUG FIXED 60 | HUG FIXED 60 | FIXED FIXED 60 | FIXED FIXED 60"],
  ["a box", "width", "hidden, FILL, the variable 90, FIXED, shown", "FIXED FIXED 60 tied | FIXED FIXED 60 tied | FIXED FIXED 60 | FIXED FIXED 60 | FIXED FIXED 60 | FIXED FIXED 60"],
  ["a box", "height", "no layout, the variable 90, a row again, HUG down", "HUG FIXED 60 tied | FIXED FIXED 60 tied | FIXED FIXED 90 tied | HUG FIXED 90 tied | HUG HUG 20"],
  ["words", "width", "HUG, the variable 90, FIXED", "FIXED HUG HEIGHT 60 tied | HUG HUG WIDTH_AND_HEIGHT all tied | FIXED HUG HEIGHT 90 tied | FIXED HUG HEIGHT 90 tied"],
  ["words", "width", "FILL, the variable 90, FIXED", "FIXED HUG HEIGHT 60 tied | FILL HUG HEIGHT 300 | FILL HUG HEIGHT 300 | FIXED HUG HEIGHT 300"],
  ["words", "width", "HUG, untied", "FIXED HUG HEIGHT 60 tied | HUG HUG WIDTH_AND_HEIGHT all tied | HUG HUG WIDTH_AND_HEIGHT all"],
  ["words", "width", "hidden, HUG, the variable 90, FIXED, shown", "FIXED HUG HEIGHT 60 tied | FIXED FIXED HEIGHT 60 tied | FIXED FIXED WIDTH_AND_HEIGHT all tied | FIXED FIXED HEIGHT 90 tied | FIXED FIXED NONE 90 tied | FIXED FIXED NONE 90 tied"],
  ["words", "height", "HUG down, the variable 90, FIXED down", "FIXED FIXED NONE 60 tied | FIXED HUG HEIGHT 15 tied | FIXED FIXED NONE 90 tied | FIXED FIXED NONE 90 tied"],
  ["words", "height", "FILL down, the variable 90, FIXED down", "FIXED FIXED NONE 60 tied | FIXED FILL NONE 200 | FIXED FILL NONE 200 | FIXED FIXED NONE 200"],
])("%s in a row, whose %s is tied to 60: %s", async (kind, field, steps, said) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const n = kind === "words" ? Object.assign(make("Text"), { characters: "Some words that break into lines" }) : round("Frame", 20);
  const all = n.width;
  wideRow().appendChild(n);
  const size = numbered(60);
  n.setBoundVariable(field, size);
  const says = () => [n.layoutSizingHorizontal, n.layoutSizingVertical, n.type === "TEXT" && n.textAutoResize, kind === "words" && n[field] === all ? "all" : n[field], n.boundVariables?.[field] && "tied"].filter(Boolean).join(" ");
  expect(after(n, steps, { size, field }, says)).toBe(said);
});

test.each<["HORIZONTAL" | "VERTICAL", string, string]>([
  ["HORIZONTAL", "a box", "FILL FIXED | FIXED FIXED | FILL FIXED"],
  ["HORIZONTAL", "a box, hidden", "FIXED FIXED | FIXED FIXED | FIXED FIXED | FILL FIXED"],
  ["HORIZONTAL", "words", "FILL HUG | FIXED FIXED | FILL HUG"],
  ["HORIZONTAL", "words, hidden", "FIXED FIXED | FIXED FIXED | FIXED FIXED | FILL HUG"],
  ["VERTICAL", "a copy", "FILL HUG | FIXED HUG | FILL HUG"],
])("a row that is %s loses its layout and has it again: %s in it, told to fill across", async (layoutMode, what, said) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const up = wideRow(layoutMode);
  const n = what.startsWith("words") ? Object.assign(make("Text"), { characters: "Words" }) : what === "a copy" ? row(round("Component")).createInstance() : make("Frame");
  up.appendChild(n);
  n.layoutSizingHorizontal = "FILL";
  if (what.endsWith("hidden")) n.visible = false;
  const says = () => `${n.layoutSizingHorizontal} ${n.layoutSizingVertical}`;
  const out = [says()];
  for (const mode of ["NONE", layoutMode]) out.push(((up.layoutMode = mode), says()));
  if (!n.visible) out.push(((n.visible = true), says()));
  expect(out.join(" | ")).toBe(said);
});

test.each(["in a row", "on the page", "hidden"])("a box that is as big as what it holds, %s: only the way in which it is given another size is fixed", (place) => {
  const sized = (width: number, height: number) => {
    const n = row(round("Frame"));
    if (place !== "on the page") wideRow().appendChild(n);
    if (place === "hidden") n.visible = false;
    n.resize(width, height);
    return [n.layoutSizingHorizontal, n.layoutSizingVertical, n.width, n.height];
  };
  expect([sized(140, 20), sized(20, 77), sized(20, 20), sized(140, 77)]).toEqual([["FIXED", "HUG", 140, 20], ["HUG", "FIXED", 20, 77], ["HUG", "HUG", 20, 20], ["FIXED", "FIXED", 140, 77]]);
});

// The last evening: a least or a most size, and the room a box's padding and line take. What is a plain size by then is made
// that large for good, and loses its tie. What is tied, hugs or fills is held there only as long as that lasts.
const LIMITS: Record<string, (n: Any, by: Any) => void> = {
  ...SIZING,
  "at least 40": (n) => void (n.minWidth = 40), "at least 80": (n) => void (n.minWidth = 80), "no least": (n) => void (n.minWidth = null),
  "at most 30": (n) => void (n.maxWidth = 30), "at most 100": (n) => void (n.maxWidth = 100), "no most": (n) => void (n.maxWidth = null), "at most 60 high": (n) => void (n.maxHeight = 60),
  "60 high": (n) => n.resize(n.width, 60), "20 wide": (n) => n.resize(20, n.height), "60 wide": (n) => n.resize(60, n.height), "70 wide": (n) => n.resize(70, n.height), "200 wide": (n) => n.resize(200, n.height), "10 high": (n) => n.resize(n.width, 10), "100 high": (n) => n.resize(n.width, 100),
  tied: (n, { size }) => n.setBoundVariable("width", size), "tied down": (n, { size }) => n.setBoundVariable("height", size),
  "the variable 60": (_, { size }) => size.setValueForMode(Object.keys(size.valuesByMode)[0], 60), "the variable 200": (_, { size }) => size.setValueForMode(Object.keys(size.valuesByMode)[0], 200),
  "padding 40 down": (n) => void (n.paddingTop = n.paddingBottom = 40), "padding 5 down": (n) => void (n.paddingTop = n.paddingBottom = 5), "padding 40 across": (n) => void (n.paddingLeft = n.paddingRight = 40),
  "a line of 30": (n) => void Object.assign(n, { strokes: [LINE], strokeAlign: "INSIDE", strokeWeight: 30 }), "a line of 30 outside": (n) => void Object.assign(n, { strokes: [LINE], strokeAlign: "OUTSIDE", strokeWeight: 30 }), "a line of 1": (n) => void (n.strokeWeight = 1),
  "the space 40": (_, { space }) => space.setValueForMode(Object.keys(space.valuesByMode)[0], 40), "the space 5": (_, { space }) => space.setValueForMode(Object.keys(space.valuesByMode)[0], 5),
};
const limited = (n: Any, steps: string, by: object, of = n) => [n, ...steps.split(", ")].map((step) => {
  if (typeof step === "string") LIMITS[step](of, by);
  return `${n.width}x${n.height}${["width", "height"].filter((f) => n.boundVariables?.[f]).map((f) => ` ${f} tied`).join("")}`;
}).join(" | ");
const ROOMS: [string, string][] = [
  ["at least 80, no least", "50x50 | 80x50 | 80x50"],
  ["at most 30, no most, 200 wide, at most 100, no most", "50x50 | 30x50 | 30x50 | 200x50 | 100x50 | 100x50"],
  ["at least 80, 20 wide, no least, 20 wide", "50x50 | 80x50 | 80x50 | 80x50 | 20x50"],
  ["at least 80, at most 30, no most, no least", "50x50 | 80x50 | 30x50 | 30x50 | 30x50"],
  ["at most 30, at least 80, no least, no most", "50x50 | 30x50 | 80x50 | 80x50 | 80x50"],
  ["at least 80, at most 30, 70 wide", "50x50 | 80x50 | 30x50 | 30x50"],
  ["200 wide, at least 80, 60 wide, at least 40", "50x50 | 200x50 | 200x50 | 80x50 | 80x50"],
  ["200 wide, at least 80, at least 40, 60 wide", "50x50 | 200x50 | 200x50 | 200x50 | 60x50"],
  ["the variable 60, tied, at least 80, no least", "50x50 | 50x50 | 60x50 width tied | 80x50 | 80x50"],
  ["the variable 90, tied, at least 80, the variable 60, the variable 90, no least", "50x50 | 50x50 | 90x50 width tied | 90x50 width tied | 80x50 width tied | 90x50 width tied | 90x50 width tied"],
  ["at least 80, the variable 60, tied, no least", "50x50 | 80x50 | 80x50 | 80x50 width tied | 60x50 width tied"],
  ["the variable 90, tied, at most 100, the variable 200, no most", "50x50 | 50x50 | 90x50 width tied | 90x50 width tied | 100x50 width tied | 200x50 width tied"],
  ["padding 40 down, 10 high, 100 high, padding 5 down", "50x50 | 50x80 | 50x80 | 50x100 | 50x100"],
  ["padding 40 down, padding 5 down", "50x50 | 50x80 | 50x80"],
  ["padding 40 across", "50x50 | 80x50"],
  ["a line of 30, a line of 1", "50x50 | 60x60 | 60x60"],
  ["a line of 30 outside", "50x50 | 50x50"],
  ["padding 40 down, at most 60 high", "50x50 | 50x80 | 50x80"],
  ["the variable 60, tied down, padding 40 down, the variable 90, padding 5 down", "50x50 | 50x50 | 50x60 height tied | 50x80 | 50x80 | 50x80"],
  ["the variable 60, padding 40 down, tied down, padding 5 down, the variable 90", "50x50 | 50x50 | 50x80 | 50x80 height tied | 50x80 height tied | 50x90 height tied"],
  ["the variable 90, tied down, the space 40, the variable 60, the space 5", "50x50 | 50x50 | 50x90 height tied | 50x90 height tied | 50x80 height tied | 50x80 height tied"],
  ["the variable 60, tied down, the space 40, the variable 90, tied down", "50x50 | 50x50 | 50x60 height tied | 50x80 | 50x80 | 50x90 height tied"],
];
test.each((["Frame", "Component"] as const).flatMap((kind) => ROOMS.map(([steps, said]) => [kind, steps, said] as const)))("a %s of 50 by 50 that holds a row: %s", (kind, steps, said) => {
  const [n, space] = [round(kind, 50, 50), numbered(5)];
  if (steps.includes("space")) for (const f of ["paddingTop", "paddingBottom"]) n.setBoundVariable(f, space);
  expect(limited(n, steps, { size: numbered(50), space })).toBe(said);
});

test.each([
  ["nothing", "the space 40, the space 5, 100 high", "50x50 height tied | 50x80 | 50x80 | 50x100"],
  ["60 high", "the space 40, the space 5", "50x60 | 50x80 | 50x80"],
  ["100 high", "the space 40, the space 5", "50x100 | 50x100 | 50x100"],
  ["70 wide", "at least 80, at most 100, no least, no most", "70x50 | 80x50 | 80x50 | 80x50 | 80x50"],
  ["200 wide", "at least 80, at most 100, no least, no most", "200x50 | 200x50 | 100x50 | 100x50 | 100x50"],
])("a copy with %s of its own, of a part that gets a least, a most or more padding: %s", (own, steps, said) => {
  const [part, size, space] = [round("Component", 50, 50), numbered(50), numbered(5)];
  if (steps.includes("space")) for (const f of ["paddingTop", "paddingBottom", "height"]) part.setBoundVariable(f, f === "height" ? size : space);
  const n = part.createInstance() as Any;
  if (own !== "nothing") LIMITS[own](n, {});
  expect(limited(n, steps, { size, space }, part)).toBe(said);
});

test("what fills its row is never less than its padding and its line, and as large as the row leaves again", () => {
  const up = Object.assign(make("Frame"), { layoutMode: "HORIZONTAL" });
  up.resize(60, 60);
  const n = round("Frame", 40, 40);
  up.appendChild(n);
  n.layoutSizingHorizontal = "FILL";
  for (const side of ["Left", "Right", "Top", "Bottom"]) n[`padding${side}`] = 40;
  const sizes = [[n.width, n.height]];
  for (const w of [200, 60]) sizes.push((up.resize(w, 60), [n.width, n.height]));
  expect(sizes).toEqual([[80, 80], [200, 80], [80, 80]]);
});

test.each([
  [2, "maxWidth", 50, "50 250"], [3, "maxWidth", 50, "50 125 125"], [2, "minWidth", 200, "200 100"], [3, "minWidth", 200, "200 50 50"],
] as const)("%s that fill a row of 300, the first with a %s of %s: %s", (count, field, value, said) => {
  const up = wideRow();
  const all = Array.from({ length: count }, () => { const n = make("Frame"); up.appendChild(n); n.layoutSizingHorizontal = "FILL"; return n; });
  all[0][field] = value;
  expect(all.map((n) => n.width).join(" ")).toBe(said);
});

// A box that turns hugs the way it had a size in, which takes that size's tie. A copy keeps what it has of its own along and
// across, so that turns with its part; but what fills its row across goes on doing so.
test.each<[string, string, string]>([
  ["a box", "width", "FIXED HUG 60x20 width tied | HUG FIXED 20x20 | HUG FIXED 20x20 | FIXED HUG 20x20"],
  ["a box", "height", "HUG FIXED 20x60 height tied | FIXED HUG 20x20 | FIXED HUG 20x20 | HUG FIXED 20x20"],
  ["a copy with nothing", "width", "FIXED HUG 60x20 width tied | HUG FIXED 20x20 | HUG FIXED 20x20 | FIXED HUG 20x20"],
  ["a copy with 140 wide", "width", "FIXED HUG 140x20 | HUG FIXED 20x20 | HUG FIXED 20x20 | FIXED HUG 20x20"],
  ["a copy with 140 wide", "height", "FIXED FIXED 140x60 height tied | FIXED FIXED 140x60 | FIXED FIXED 140x60 | FIXED FIXED 140x60"],
  ["a copy with FILL", "width", "FILL HUG 300x20 | FILL FIXED 300x20 | FILL FIXED 300x20 | FILL HUG 300x20"],
  ["a copy with FILL", "height", "FILL FIXED 300x60 height tied | FILL FIXED 300x60 | FILL FIXED 300x60 | FILL FIXED 300x60"],
])("%s of its own, its %s tied to 60: turned, the variable 90, turned back", (what, field, said) => {
  const n = row(round(what === "a box" ? "Frame" : "Component"));
  const size = numbered(60);
  n.setBoundVariable(field, size);
  const it = what === "a box" ? n : n.createInstance();
  if (it !== n) wideRow().appendChild(it);
  if (what.endsWith("wide")) it.resize(140, it.height);
  if (what.endsWith("FILL")) it.layoutSizingHorizontal = "FILL";
  const says = () => `${it.layoutSizingHorizontal} ${it.layoutSizingVertical} ${it.width}x${it.height}${["width", "height"].filter((f) => it.boundVariables?.[f]).map((f) => ` ${f} tied`).join("")}`;
  const out = [says()];
  for (const step of [() => void (n.layoutMode = "VERTICAL"), () => size.setValueForMode(Object.keys(size.valuesByMode)[0], 90), () => void (n.layoutMode = "HORIZONTAL")]) out.push((step(), says()));
  expect(out.join(" | ")).toBe(said);
});

test("a copy of a look that fills its set says it has a size of its own, and is as large as the look", () => {
  const [a, b] = [round("Component", 60, 20), round("Component", 60, 20)];
  Object.assign(a, { name: "Kind=A" });
  Object.assign(b, { name: "Kind=B" });
  const set = figma.combineAsVariants([a, b], figma.currentPage) as Any;
  set.layoutMode = "VERTICAL";
  set.resize(440, 200);
  const n = a.createInstance() as Any;
  wideRow().appendChild(n);
  a.layoutSizingHorizontal = "FILL";
  const says = () => [a, n].map((it) => `${it.layoutSizingHorizontal} ${it.width}`).join(", ");
  const at = says();
  set.resize(640, 200);
  expect([at, says()]).toEqual(["FILL 440, FIXED 440", "FILL 640, FIXED 640"]);
});

// What is kept to both sides of a box that gets narrower than the two distances is turned over, for good: it starts at its
// other end from then on. Its place and its size say nothing of that; only all of its transform puts it right.
const kept = (n: Any, axis = 0) => `${n[axis ? "y" : "x"]} ${n[axis ? "height" : "width"]}${n.relativeTransform[axis][axis] < 0 ? " turned over" : ""}`;
/** A block 10 from either side of a box of 100 by 100, and kept so. */
const between = (constraints: object, width: number, height: number) => {
  const up = wideRow();
  up.resize(100, 100);
  const n = block(up, width, height);
  n.layoutPositioning = "ABSOLUTE";
  if (width === 80) n.x = 10;
  else n.y = 10;
  n.constraints = constraints;
  return { up, n };
};
test.each<[string, (n: Any) => void, string]>([
  ["nothing", () => {}, "95 90 turned over | 195 190 turned over"],
  ["its place and its size", (n) => { n.x = 10; n.resize(80, 20); }, "10 80 turned over | 110 180 turned over"],
  ["all of its transform", (n) => void (n.relativeTransform = [[1, 0, 10], [0, 1, 0]]), "10 90 | 10 190"],
  ["a place in the row, and out of it again", (n) => { n.layoutPositioning = "AUTO"; n.layoutPositioning = "ABSOLUTE"; n.x = 10; }, "10 90 turned over | 110 190 turned over"],
  ["the left to keep to", (n) => { n.constraints = { horizontal: "MIN", vertical: "MIN" }; n.x = 10; }, "10 90 turned over | 10 90 turned over"],
])("kept to both sides, 10 from each, in a box of 100, 15 and 100; then given %s, and the box 200", (_, give, said) => {
  const { up, n } = between({ horizontal: "STRETCH", vertical: "MIN" }, 80, 20);
  const out = [kept(n)];
  for (const w of [15, 100]) out.push((up.resize(w, 100), kept(n)));
  give(n);
  out.push(kept(n));
  up.resize(200, 100);
  expect([...out, kept(n)].join(" | ")).toBe(`10 80 | 10 5 turned over | 95 90 turned over | ${said}`);
});

test("kept to the top and the bottom it is turned over too, and where the words of a box that hugs are emptied for a moment", async () => {
  const { up, n } = between({ horizontal: "MIN", vertical: "STRETCH" }, 20, 80);
  const out = [kept(n, 1)];
  for (const h of [15, 100]) out.push((up.resize(100, h), kept(n, 1)));
  expect(out).toEqual(["10 80", "10 5 turned over", "95 90 turned over"]);

  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const [hugs, text] = [row(make("Frame")), Object.assign(make("Text"), { characters: "Words here" })];
  hugs.appendChild(text);
  const wide = hugs.width;
  const line = block(hugs, 20, 2);
  line.layoutPositioning = "ABSOLUTE";
  line.x = 10;
  line.resize(wide - 20, 2);
  line.constraints = { horizontal: "STRETCH", vertical: "MIN" };
  const said = [kept(line)];
  text.characters = "";
  said.push(kept(line));
  text.characters = "Words here";
  expect([...said, kept(line)]).toEqual([`10 ${wide - 20}`, "10 20 turned over", `${wide + 10} ${wide + 20} turned over`]);
});

test.each<[string, number, string]>([["minWidth", 60, "10 80 | 10 60 | 10 310 | 10 110"], ["maxWidth", 100, "10 80 | 10 30 | 10 100 | 10 100"]])("kept to both sides, with a %s of %s: what it is held to is how it is kept from then on", (field, value, said) => {
  const { up, n } = between({ horizontal: "STRETCH", vertical: "MIN" }, 80, 20);
  n[field] = value;
  const out = [`${n.x} ${n.width}`];
  for (const w of [50, 300, 100]) out.push((up.resize(w, 100), `${n.x} ${n.width}`));
  expect(out.join(" | ")).toBe(said);
});

test("a box out of its row that grows for its padding keeps its middle where it is kept to both sides, else its left", () => {
  const places = ["STRETCH", "MIN"].map((horizontal) => {
    const up = Object.assign(make("Frame"), { layoutMode: "HORIZONTAL" });
    up.resize(60, 60);
    const n = round("Frame", 40, 40);
    up.appendChild(n);
    n.layoutPositioning = "ABSOLUTE";
    n.x = 10;
    n.constraints = { horizontal, vertical: "MIN" };
    n.paddingLeft = n.paddingRight = 40;
    const out = [n.x, n.width];
    up.resize(200, 60);
    return [...out, n.x, n.width];
  });
  expect(places).toEqual([[-10, 80, -10, 220], [10, 80, 10, 80]]);
});

// The last night: a copy that has a padding, a least or a tie of its own, and a box that is neither a row nor in one.
const TAKING: Record<string, (it: Any, n: number, by: Any) => void> = {
  high: (it, n) => it.resize(50, n), padding: (it, n) => void (it.paddingTop = it.paddingBottom = n), least: (it, n) => void (it.minHeight = n),
  "takes the space": (it, _, { space }) => ["paddingTop", "paddingBottom"].forEach((f) => it.setBoundVariable(f, space)),
  "takes the size": (it, _, { size }) => it.setBoundVariable("height", size), "gives the size back": (it) => it.setBoundVariable("height", null),
  "takes the least": (it, _, { limit }) => it.setBoundVariable("minHeight", limit), "takes the most": (it, _, { limit }) => it.setBoundVariable("maxHeight", limit),
  "is a row": (it) => void (it.layoutMode = "HORIZONTAL"),
};
const heights = (steps: string, things: Record<string, Any>) => {
  const by = { space: numbered(20), size: numbered(60), limit: numbered(40) } as Record<string, Any>;
  const said = () => Object.values(things).map((n) => `${n.height}${n.boundVariables.height ? " tied" : ""}`).join(", ");
  return [said(), ...steps.split("; ").map((step) => {
    const [, who, what, n] = /^(\w+) (.*?) ?(\d*)$/.exec(step)!;
    if (by[who]) by[who].setValueForMode(Object.keys(by[who].valuesByMode)[0], Number(n));
    else TAKING[what](things[who], Number(n), by);
    return said();
  })].join(" | ");
};
test.each([
  ["part high 100; copy padding 40; part high 60; part high 30; part high 100", "50, 50 | 100, 100 | 100, 100 | 60, 80 | 30, 80 | 100, 80"],
  ["part high 100; copy least 80; part high 60; part high 30; part high 100", "50, 50 | 100, 100 | 100, 100 | 60, 80 | 30, 80 | 100, 80"],
  ["copy padding 40; copy padding 0; copy high 50; part high 30", "50, 50 | 50, 80 | 50, 80 | 50, 50 | 30, 50"],
  ["copy takes the space; space is 40; space is 5; part high 30", "50, 50 | 50, 50 | 50, 80 | 50, 80 | 30, 80"],
  ["part high 100; copy takes the space; part high 60; space is 40; part high 100", "50, 50 | 100, 100 | 100, 100 | 60, 60 | 60, 80 | 100, 80"],
  ["part takes the size; copy padding 40; size is 90; copy padding 0", "50, 50 | 60 tied, 60 tied | 60 tied, 80 tied | 90 tied, 90 tied | 90 tied, 90 tied"],
  ["part takes the size; size is 90; copy padding 40; copy padding 0; copy high 90", "50, 50 | 60 tied, 60 tied | 90 tied, 90 tied | 90 tied, 90 tied | 90 tied, 90 tied | 90 tied, 90 tied"],
])("a part of 50 by 50 and its copy: %s", (steps, said) => {
  const part = round("Component", 50, 50);
  expect(heights(steps, { part, copy: part.createInstance() })).toBe(said);
});

test.each([
  ["box takes the least; limit is 80; limit is 40", "50 | 50 | 50 | 50"],
  ["box takes the size; box takes the least; limit is 80; limit is 40; size is 90", "50 | 60 tied | 60 tied | 60 tied | 60 tied | 90 tied"],
  ["box takes the size; box takes the most; limit is 30; limit is 80; size is 90", "50 | 60 tied | 60 tied | 60 tied | 60 tied | 80 tied"],
  ["box takes the least; limit is 80; box high 60; limit is 40; limit is 80", "50 | 50 | 50 | 60 | 60 | 60"],
  ["box takes the size; box takes the least; limit is 80; box gives the size back; box takes the size", "50 | 60 tied | 60 tied | 60 tied | 60 | 80 tied"],
  ["box takes the most; box high 60; limit is 30; box high 20; box high 60", "50 | 50 | 60 | 60 | 20 | 60"],
  ["box takes the size; box takes the most; size is 90; limit is 80; limit is 30; box is a row", "50 | 60 tied | 60 tied | 40 tied | 40 tied | 40 tied | 30"],
  ["box takes the least; box takes the size; limit is 80; size is 90; size is 60; limit is 40", "50 | 50 | 60 tied | 60 tied | 90 tied | 80 tied | 80 tied"],
])("a box of 50 by 50 that is no row and in none is held to a tied least or most only as the tie of its size gives it one: %s", (steps, said) => {
  const box = make("Frame");
  box.resize(50, 50);
  expect(heights(steps, { box })).toBe(said);
});

test.each([
  ["n takes the least; limit is 80; limit is 40", "50 | 50 | 80 | 80"],
  ["n takes the size; n takes the least; limit is 80; limit is 40; size is 90", "50 | 60 tied | 60 tied | 80 | 80 | 80"],
  ["n high 60; n takes the most; limit is 30; limit is 80", "50 | 60 | 40 | 30 | 30"],
  ["n takes the size; n takes the most; limit is 30; limit is 80; size is 90", "50 | 60 tied | 40 | 30 | 30 | 30"],
])("a row of 50 by 50 is as large as a tied least or most makes it, for good: %s", (steps, said) => {
  expect(heights(steps, { n: round("Frame", 50, 50) })).toBe(said);
});

test("a plain least or most is refused on what is no row and in none", () => {
  for (const f of ["minWidth", "maxWidth", "minHeight", "maxHeight"]) expect(() => void (make("Frame")[f] = 80)).toThrow(`in set_${f}: Can only set ${f} on auto layout nodes and their children`);
});

test("one that is turned over by hand says its right edge as its place, and is seen to the left of that", () => {
  const up = make("Frame");
  up.resize(200, 100);
  const n = block(up, 40, 20);
  const seen = () => [n.x, n.absoluteBoundingBox.x - up.absoluteBoundingBox.x, n.width];
  n.x = 10;
  const out = [seen()];
  for (const step of [() => void (n.relativeTransform = [[-1, 0, 50], [0, 1, 10]]), () => void (n.x = 100), () => n.resize(60, 20), () => void (n.relativeTransform = [[1, 0, 40], [0, 1, 10]])]) out.push((step(), seen()));
  expect(out).toEqual([[10, 10, 40], [50, 10, 40], [100, 60, 40], [100, 40, 60], [40, 40, 60]]);
});

test("a second tie to the variable a size is tied to already changes nothing: it is as large as an older padding held it, until it is untied first", () => {
  const n = round("Frame", 50, 50);
  expect(heights("n padding 40; n takes the size; n padding 5; n takes the size; n gives the size back; n takes the size", { n })).toBe("50 | 80 | 80 tied | 80 tied | 80 tied | 80 | 60 tied");
});

test.each<[string, (n: Any) => void, string, string?]>([
  ["fill", (n) => void (n.fills = [LINE]), "fills"],
  ["line", (n) => void (n.strokes = [LINE]), "strokes"],
  ["line's width", (n) => void (n.strokeWeight = 5), "stokeTopWeight strokeBottomWeight strokeLeftWeight strokeRightWeight strokeWeight"],
  ["one side's width", (n) => void (n.strokeTopWeight = 5), "stokeTopWeight"],
  ["corners", (n) => void (n.cornerRadius = 9), "bottomLeftRadius bottomRightRadius cornerRadius topLeftRadius topRightRadius"],
  ["one corner", (n) => void (n.topLeftRadius = 9), "topLeftRadius"],
  ["opacity", (n) => void (n.opacity = 0.5), "opacity"],
  ["gap", (n) => void (n.itemSpacing = 9), "itemSpacing"],
  ["padding", (n) => void (n.paddingLeft = 9), "paddingLeft"],
  ["alignment", (n) => void (n.primaryAxisAlignItems = "CENTER"), "primaryAxisAlignItems"],
  ["least width", (n) => void (n.minWidth = 80), "height minHeight minWidth width"],
  ["tie", (n) => n.setBoundVariable("itemSpacing", numbered(9)), "boundVariables", "boundVariables itemSpacing"],
  ["side its line lies on", (n) => void (n.strokeAlign = "OUTSIDE"), "strokeAlign"],
  ["way it cuts what it holds", (n) => void (n.clipsContent = !n.clipsContent), "clipsContent"],
])("a copy given another %s says so, also once it has its part's again, until all it has of its own is taken off", (_, give, said, then = said) => {
  const part = round("Component", 50, 50);
  const n = part.createInstance() as Any;
  const own = () => n.overrides.flatMap((o: Any) => o.overriddenFields).sort().join(" ");
  give(n);
  const out = [own()];
  for (const f of ["fills", "strokes", ...SIDES, "topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius", "opacity", "itemSpacing", "paddingLeft", "primaryAxisAlignItems", "minWidth", "strokeAlign", "clipsContent"]) if (JSON.stringify(n[f]) !== JSON.stringify(part[f])) n[f] = part[f];
  n.resize(50, 50);
  out.push(own());
  n.removeOverrides();
  part.resize(70, 30);
  expect([...out, own(), n.width, n.height]).toEqual([said, then, "", 70, 30]);
});

/** For each field: what the first look has, what another has, what a copy is given, and what Figma then says it has of its own. */
const BLUR = { type: "LAYER_BLUR", blurType: "NORMAL", radius: 4, visible: true };
const CYAN = { type: "SOLID", color: { r: 0, g: 1, b: 1 } };
const IN_LOOKS: [string, unknown, unknown, unknown, string?][] = [
  ["primaryAxisAlignItems", "MIN", "MAX", "CENTER"],
  ["counterAxisAlignItems", "MIN", "MAX", "CENTER"],
  ["paddingLeft", 8, 12, 30],
  ["itemSpacing", 6, 9, 30],
  ["topLeftRadius", 3, 4, 9],
  ["opacity", 0.9, 0.7, 0.5],
  ["strokes", [], [CYAN], [LINE]],
  ["strokeAlign", "INSIDE", "CENTER", "OUTSIDE"],
  ["strokeTopWeight", 1, 2, 5, "stokeTopWeight"],
  ["fills", [], [CYAN], [LINE]],
  ["effects", [], [{ ...BLUR, radius: 9 }], [BLUR]],
  ["minWidth", 10, 20, 40, "minHeight minWidth"],
  ["maxWidth", 400, 300, 200, "maxHeight maxWidth"],
];
/** Two looks of one part, each with its own value in a field, and a copy of the first. */
const inLooks = (field: string, first: unknown, other: unknown) => {
  const looks = [first, other].map((v, i) => Object.assign(row(make("Component"), "HORIZONTAL", 0), { name: `Look=${i}`, [field]: copyOf(v) }));
  figma.combineAsVariants(looks, figma.currentPage);
  const n = looks[0].createInstance() as Any;
  return { looks, n, is: () => JSON.stringify(n[field]), says: () => n.overrides.flatMap((o: Any) => o.overriddenFields).sort().join(" ") };
};
const copyOf = (v: unknown): Any => JSON.parse(JSON.stringify(v));
test.each(IN_LOOKS)("a copy given another look has that one's own %s where the two differ, and what it was given with its first look again", (field, first, other, given, listed = field) => {
  const { looks, n, is, says } = inLooks(field, first, other);
  n[field] = copyOf(given);
  const theirs = is();
  const out = [says()];
  n.swapComponent(looks[1]);
  expect(is()).toBe(JSON.stringify((looks[1] as Any)[field]));
  out.push(says());
  // Let go there, it still has it with its first look. Let go with that, it is gone for good.
  n.removeOverrides();
  n.swapComponent(looks[0]);
  expect(is()).toBe(theirs);
  out.push(says());
  n.removeOverrides();
  for (const c of [looks[1], looks[0]]) {
    n.swapComponent(c);
    expect(is()).toBe(JSON.stringify((c as Any)[field]));
  }
  expect([...out, says()]).toEqual([listed, "", listed, ""]);
});

test.each(IN_LOOKS)("a copy given another look keeps its own %s where the two are alike", (field, first, _, given, listed = field) => {
  const { looks, n, is, says } = inLooks(field, first, first);
  n[field] = copyOf(given);
  const theirs = is();
  n.swapComponent(looks[1]);
  expect([is(), says()]).toEqual([theirs, listed]);
});

test("a copy shown or hidden by a variable says only that it is tied, and stays so when it is let go, without the tie", () => {
  const n = make("Component").createInstance() as Any;
  const group = figma.variables.createVariableCollection("Shown");
  const shown = figma.variables.createVariable("shown", group, "BOOLEAN");
  shown.setValueForMode(group.modes[0].modeId, false);
  n.setBoundVariable("visible", shown);
  const is = () => [n.visible, "visible" in n.boundVariables, n.overrides.flatMap((o: Any) => o.overriddenFields)];
  const tied = is();
  n.removeOverrides();
  expect([tied, is()]).toEqual([[false, true, ["boundVariables"]], [false, false, []]]);
});

test("two looks are alike in what both have from the same variable, whatever they had before that", () => {
  const { looks, n } = inLooks("topLeftRadius", 3, 4);
  const eight = numbered(8);
  for (const c of looks as Any[]) c.setBoundVariable("topLeftRadius", eight);
  n.topLeftRadius = 9;
  n.swapComponent(looks[1]);
  expect([n.topLeftRadius, n.boundVariables.topLeftRadius]).toEqual([9, undefined]);
});

/** Numbers a part has, by their fields: the part's own, someone's on a copy of it, and what Figma calls it. */
const NUMBERS: [string, string[], number, number, string][] = [
  ["opacity", ["opacity"], 1, 0.33, "opacity"], ["padding", ["paddingLeft"], 1, 30, "paddingLeft"], ["gap", ["itemSpacing"], 1, 30, "itemSpacing"],
  ["corner", ["topLeftRadius"], 1, 17, "topLeftRadius"], ["corners", ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"], 1, 17, "bottomLeftRadius bottomRightRadius topLeftRadius topRightRadius"],
  ["side's line", ["strokeTopWeight"], 1, 7, "stokeTopWeight"], ["least width", ["minWidth"], 10, 44, "minHeight minWidth"],
];
/** What a copy is before its part gets a tie there, and what Figma says then: its part tied, its part as before, another look that is tied, given its number again, the first look, let go. */
const BEFORE: [string, (n: Any, fields: string[], own: number, two: Any) => void, string][] = [
  ["a number of its own", (n, fields, own) => fields.forEach((f) => void (n[f] = own)), "OWN [IT] | TWO tied [IT] | OWN [IT] | FIVE tied [] | OWN [TIE IT] | OWN [TIE IT] | TWO tied []"],
  ["a number of its own, untied where nothing is tied", (n, fields, own) => fields.forEach((f) => (void (n[f] = own), n.setBoundVariable(f, null))), "OWN [IT] | TWO tied [IT] | OWN [IT] | FIVE tied [] | OWN [TIE IT] | OWN [TIE IT] | TWO tied []"],
  ["a number of its own, once tied and untied", (n, fields, own, two) => fields.forEach((f) => (n.setBoundVariable(f, two), n.setBoundVariable(f, null), void (n[f] = own))), "OWN [TIE IT] | OWN [TIE IT] | OWN [TIE IT] | FIVE [TIE] | OWN [TIE IT] | OWN [TIE IT] | TWO tied []"],
  ["nothing of its own", () => {}, "ITS [] | TWO tied [] | ITS [] | FIVE tied [] | OWN [TIE IT] | TWO [TIE] | TWO tied []"],
];
test.each(NUMBERS.flatMap(([name, fields, its, own, it]) => BEFORE.map(([before, give, said]) => [before, name, { fields, its, own, it, give, said }] as const)))("a copy with %s for its %s shows its part's variable as soon as that is tied, unless it has no tie of its own", (_, name, { fields, its, own, it, give, said }) => {
  const looks = ["Light", "Dark"].map((l) => Object.assign(row(make("Component"), "HORIZONTAL", 0), { name: `Theme=${l}`, strokes: [LINE] })) as Any[];
  figma.combineAsVariants(looks, figma.currentPage);
  const [two, five] = (name === "opacity" ? [60, 70] : [2, 5]).map(numbered);
  const put = (n: Any, to: Any) => fields.forEach((f) => { n.setBoundVariable(f, typeof to === "number" ? null : to); if (typeof to === "number") n[f] = to; });
  put(looks[0], its);
  put(looks[1], five);
  const n = looks[0].createInstance() as Any;
  const out: string[] = [];
  const say = () => void out.push(`${[...new Set(fields.map((f) => `${Math.round(n[f] * 100) / 100}${n.boundVariables[f] ? " tied" : ""}`))].join(", ")} [${n.overrides.flatMap((o: Any) => o.overriddenFields).filter((f: string) => fields[0] !== "minWidth" || !/^(width|height)$/.test(f)).sort().join(" ")}]`);
  give(n, fields, own, two);
  say();
  for (const step of [() => put(looks[0], two), () => put(looks[0], its), () => (put(looks[0], two), n.swapComponent(looks[1])), () => put(n, own), () => n.swapComponent(looks[0]), () => n.removeOverrides()]) {
    step();
    say();
  }
  const words: Record<string, string> = { OWN: String(own), ITS: String(its), TWO: name === "opacity" ? "0.6" : "2", FIVE: name === "opacity" ? "0.7" : "5", IT: it, TIE: "boundVariables" };
  const sorted = (s: string) => s.replace(/\[(.*?)\]/g, (_, all: string) => `[${all.split(" ").sort().join(" ")}]`);
  expect(out.join(" | ")).toBe(sorted(said.replace(/OWN|ITS|TWO|FIVE|IT|TIE/g, (w) => words[w])));
});

test("a copy tied to a variable of its own stays so in another look and whatever its part is given", () => {
  const { looks, n } = inLooks("itemSpacing", 6, 9);
  n.setBoundVariable("itemSpacing", numbered(26));
  const is = () => [n.itemSpacing, "itemSpacing" in n.boundVariables, n.overrides.flatMap((o: Any) => o.overriddenFields)];
  const out = [is()];
  for (const step of [() => n.swapComponent(looks[1]), () => (looks[1] as Any).setBoundVariable("itemSpacing", numbered(8)), () => n.swapComponent(looks[0]), () => void ((looks[0] as Any).itemSpacing = 7)]) out.push((step(), is()));
  expect(out).toEqual(Array(5).fill([26, true, ["boundVariables"]]));
  n.removeOverrides();
  expect(is()).toEqual([7, false, []]);
});

test.each([
  ["width", "26 tied x 50 [boundVariables] | 26 tied x 70 [boundVariables] | 26 tied x 33 [boundVariables height width] | 26 tied x 33 [boundVariables height width] | 26 x 33 [boundVariables height width] | 26 x 33 [boundVariables height width]"],
  ["height", "100 x 26 tied [boundVariables] | 110 x 26 tied [boundVariables] | 33 x 26 tied [boundVariables height width] | 33 x 26 tied [boundVariables height width] | 33 x 26 [boundVariables height width] | 33 x 26 [boundVariables height width]"],
])("a copy whose %s alone is tied is as large as its part the other way, until it is given a size there or loses the tie", (field, said) => {
  const part = round("Component", 100, 50);
  const n = part.createInstance() as Any;
  const out: string[] = [];
  const say = () => void out.push(`${n.width}${n.boundVariables.width ? " tied" : ""} x ${n.height}${n.boundVariables.height ? " tied" : ""} [${n.overrides.flatMap((o: Any) => o.overriddenFields).sort().join(" ")}]`);
  for (const step of [() => n.setBoundVariable(field, numbered(26)), () => part.resize(110, 70), () => (field === "width" ? n.resize(26, 33) : n.resize(33, 26)), () => part.resize(120, 80), () => n.setBoundVariable(field, null), () => part.resize(130, 90)]) {
    step();
    say();
  }
  expect(out.join(" | ")).toBe(said);
});

test("all four sides of a copy's line tied to a variable of its own show its part's number once that loses its tie, until they are tied again", () => {
  const { looks, n } = inLooks("strokeWeight", 1, 3);
  const [two, nine] = [2, 9].map(numbered);
  const tie = (it: Any, v: Any) => SIDES.forEach((f) => it.setBoundVariable(f, v));
  tie(looks[0], two);
  tie(n, nine);
  const is = () => `${SIDES.map((f) => n[f]).join(" ")}${n.boundVariables.strokeTopWeight.id === nine.id ? " tied to its own" : ""}`;
  const out = [is()];
  const steps = [() => (tie(looks[0], null), void ((looks[0] as Any).strokeWeight = 1)), () => tie(n, nine), () => void ((looks[0] as Any).strokeWeight = 4), () => tie(looks[0], two), () => n.swapComponent(looks[1]), () => n.setBoundVariable("strokeTopWeight", nine)];
  for (const step of steps) out.push((step(), is()));
  expect(out).toEqual(["9 9 9 9", "1 1 1 1", "9 9 9 9", "9 9 9 9", "9 9 9 9", "3 3 3 3", "9 9 9 9"].map((it) => `${it} tied to its own`));
});

test("what a copy was given goes on being said beside a tie of its own", () => {
  const n = row(make("Component"), "HORIZONTAL", 0).createInstance() as Any;
  const own = () => n.overrides.flatMap((o: Any) => o.overriddenFields).sort().join(" ");
  const out = [];
  for (const v of [numbered(9), null, numbered(9)]) out.push((n.setBoundVariable("itemSpacing", v), own()));
  expect(out).toEqual(["boundVariables", "boundVariables itemSpacing", "boundVariables itemSpacing"]);
});

test("the four sides of a copy's line given one number one after the other are its line's width too", () => {
  const n = make("Component").createInstance() as Any;
  const own = () => n.overrides.flatMap((o: Any) => o.overriddenFields).sort().join(" ");
  const out = SIDES.map((f) => (void (n[f] = 7), own()));
  expect(out.slice(2)).toEqual(["stokeTopWeight strokeBottomWeight strokeRightWeight", "stokeTopWeight strokeBottomWeight strokeLeftWeight strokeRightWeight strokeWeight"]);
});

test("a copy of a part that hugs goes on hugging where it is tied", () => {
  const part = row(make("Component"), "HORIZONTAL", 1) as Any;
  block(part, 20, 20);
  const n = part.createInstance() as Any;
  const is = () => [n.width, n.height, n.layoutSizingHorizontal, "width" in n.boundVariables, n.overrides.flatMap((o: Any) => o.overriddenFields).sort()];
  n.setBoundVariable("width", numbered(26));
  const out = [is()];
  part.paddingLeft = 31;
  expect([...out, is()]).toEqual([[22, 22, "HUG", true, ["boundVariables", "height", "width"]], [52, 22, "HUG", true, ["boundVariables", "height", "width"]]]);
});

/** A look that turns: what it lines up otherwise, what a copy was given, and how that is then: at first, in that look, back, given it again with the rest as its part has it, and back once more. */
test.each<[string, Record<string, string>, Record<string, string>, string]>([
  ["alike", {}, { along: "MAX" }, "row MAX MIN | column MIN MAX | row MAX MIN | column MAX MIN | row MIN MAX"],
  ["alike", {}, { across: "MAX" }, "row MIN MAX | column MAX MIN | row MIN MAX | column MIN MAX | row MAX MIN"],
  ["alike", {}, { along: "MAX", across: "CENTER" }, "row MAX CENTER | column CENTER MAX | row MAX CENTER | column MAX CENTER | row CENTER MAX"],
  ["alike", {}, { along: "SPACE_BETWEEN", across: "CENTER" }, "row SPACE_BETWEEN CENTER | column SPACE_BETWEEN MIN | row SPACE_BETWEEN MIN | column SPACE_BETWEEN CENTER | row SPACE_BETWEEN MIN"],
  ["another way along", { along: "CENTER" }, { along: "MAX" }, "row MAX MIN | column CENTER MAX | row MAX MIN | column MAX MIN | row MIN MIN"],
  ["another way along", { along: "CENTER" }, { across: "MAX" }, "row MIN MAX | column CENTER MIN | row MIN MAX | column CENTER MAX | row MAX MAX"],
  ["another way along", { along: "CENTER" }, { along: "MAX", across: "CENTER" }, "row MAX CENTER | column CENTER MAX | row MAX CENTER | column MAX CENTER | row CENTER CENTER"],
  ["another way across", { across: "CENTER" }, { along: "MAX" }, "row MAX MIN | column MIN CENTER | row MAX MIN | column MAX CENTER | row MAX MAX"],
  ["another way across", { across: "CENTER" }, { across: "MAX" }, "row MIN MAX | column MAX CENTER | row MIN MAX | column MIN MAX | row MIN MIN"],
  ["another way across", { across: "CENTER" }, { along: "MAX", across: "CENTER" }, "row MAX CENTER | column CENTER CENTER | row MAX CENTER | column MAX CENTER | row MAX MAX"],
  ["another way across", { across: "CENTER" }, { along: "SPACE_BETWEEN", across: "CENTER" }, "row SPACE_BETWEEN CENTER | column MIN CENTER | row SPACE_BETWEEN CENTER | column SPACE_BETWEEN CENTER | row SPACE_BETWEEN CENTER"],
])("a copy given a look that turns, lined up %s %j: what it was given, %j, turns with it", (_, other, own, said) => {
  const named = (it: Record<string, string>) => Object.fromEntries(Object.entries(it).map(([k, v]) => [k === "along" ? "primaryAxisAlignItems" : "counterAxisAlignItems", v]));
  const looks = ["HORIZONTAL", "VERTICAL"].map((way, i) => Object.assign(row(make("Component"), way, 0), { name: `Theme=${i}` }, i ? named(other) : {})) as Any[];
  figma.combineAsVariants(looks, figma.currentPage);
  const n = looks[0].createInstance() as Any;
  const out: string[] = [];
  const say = () => void out.push(`${n.layoutMode === "HORIZONTAL" ? "row" : "column"} ${n.primaryAxisAlignItems} ${n.counterAxisAlignItems}`);
  Object.assign(n, named(own));
  say();
  for (const step of [() => n.swapComponent(looks[1]), () => n.swapComponent(looks[0]), () => (n.swapComponent(looks[1]), Object.assign(n, named(own), named({ ...("along" in own ? {} : { along: other.along ?? "MIN" }), ...("across" in own ? {} : { across: other.across ?? "MIN" }) }))), () => n.swapComponent(looks[0])]) {
    step();
    say();
  }
  expect(out.join(" | ")).toBe(said);
});

test("a baseline a copy of a row was given is its middle in a look that is a column, and stays that", () => {
  const looks = ["HORIZONTAL", "VERTICAL"].map((way, i) => Object.assign(row(make("Component"), way, 0), { name: `Theme=${i}` })) as Any[];
  figma.combineAsVariants(looks, figma.currentPage);
  const n = looks[0].createInstance() as Any;
  n.counterAxisAlignItems = "BASELINE";
  const is = () => [n.primaryAxisAlignItems, n.counterAxisAlignItems];
  const out = [is()];
  for (const c of [looks[1], looks[0]]) out.push((n.swapComponent(c), is()));
  expect(out).toEqual([["MIN", "BASELINE"], ["CENTER", "MIN"], ["MIN", "CENTER"]]);
});

test("a copy goes along as its part does, whatever it is told, and so does what is in it", () => {
  const part = row(make("Component"), "HORIZONTAL", 0);
  part.appendChild(row(make("Frame"), "VERTICAL", 0));
  const n = part.createInstance() as Any;
  const ways = () => [n.layoutMode, n.children[0].layoutMode, n.overrides];
  for (const v of ["VERTICAL", "NONE"]) {
    n.layoutMode = v;
    n.children[0].layoutMode = "HORIZONTAL";
    expect(ways()).toEqual(["HORIZONTAL", "VERTICAL", []]);
  }
});

test("a copy whose own values are taken off keeps its look, its words, whether it shows and what it keeps to, but not its name, its notes or its place", () => {
  const [a, b] = ["Light", "Dark"].map((l) => Object.assign(row(make("Component")), { name: `Theme=${l}` }));
  for (const c of [a, b]) c.appendChild(make("Text"));
  const set = Object.assign(figma.combineAsVariants([a, b], figma.currentPage) as Any, { name: "part" });
  const id = set.addComponentProperty("words", "TEXT", "words");
  for (const c of [a, b]) c.children[0].componentPropertyReferences = { characters: id };
  const up = wideRow();
  const n = a.createInstance() as Any;
  up.appendChild(n);
  n.swapComponent(b);
  n.setProperties({ [id]: "Mine" });
  Object.assign(n, { name: "Mine", layoutPositioning: "ABSOLUTE", constraints: { horizontal: "MAX", vertical: "MIN" }, visible: false }).x = 30;
  n.setSharedPluginData("probe", "key", "noted");
  expect(n.overrides).toEqual([{ id: n.id, overriddenFields: ["layoutPositioning", "name", "pluginData"] }]);
  n.removeOverrides();
  expect([n.componentProperties[id].value, n.componentProperties.Theme.value, n.visible, n.constraints.horizontal, n.name, n.getSharedPluginData("probe", "key"), n.layoutPositioning, n.x, n.y]).toEqual(["Mine", "Dark", false, "MAX", "part", "", "AUTO", 0, 0]);
});

/** What a copy says of how it fills, how large it is, and what is its own. */
const saysFill = (n: Any) => [n.layoutSizingHorizontal, n.layoutSizingVertical, ...(n.layoutGrow ? ["along"] : []), ...(n.layoutAlign === "STRETCH" ? ["across"] : []), `${n.width}x${n.height}`, ...n.overrides.map((o: Any) => `[${[...o.overriddenFields].sort().join(" ")}]`)].join(" ");
/** A copy of a part 40 by 40, or as big as the 36 by 15 it holds, that fills a card of 100 by 90 one way. */
const filling = (layoutMode: string, way: string, how: string) => {
  const part = row(make("Component"));
  const held = block(part, 36, 15);
  if (how === "FIXED") part.resize(40, 40);
  const card = make("Component");
  card.layoutMode = layoutMode;
  card.layoutSizingHorizontal = card.layoutSizingVertical = "FIXED";
  card.resize(100, 90);
  const n = part.createInstance();
  card.appendChild(n);
  n[way] = "FILL";
  return { part, held, card, n };
};
/** Which way it fills a card that lays out so, by Figma's older names too, and how large it is then. */
const itsWay = (layoutMode: string, way: string, how: string) => {
  const across = way.endsWith("Horizontal");
  const said = (is: string, ...more: string[]) => [...(across ? [is, how] : [how, is]), ...more].join(" ");
  const size = { FIXED: across ? "100x40" : "40x90", HUG: across ? "100x15" : "36x90" }[how]!;
  const mode = how === "FIXED" ? [] : [across ? "primaryAxisSizingMode" : "counterAxisSizingMode"];
  const listed = (...fields: string[]) => ([...fields, ...mode].length ? [`[${[...fields, ...mode].sort().join(" ")}]`] : []);
  return { said, size, listed, along: (layoutMode === "HORIZONTAL") === across ? "along" : "across" };
};
const LET_GO: [string, string, string, string, string][] = [
  ["VERTICAL", "layoutSizingHorizontal", "FIXED", "FILL FIXED across 100x40 [height width] | FILL FIXED across 130x40 [height width]", "FIXED FIXED across 40x40 | FILL FIXED across 100x40 [height width]"],
  ["VERTICAL", "layoutSizingHorizontal", "HUG", "HUG HUG across 36x15 | HUG HUG across 36x15", "HUG HUG across 36x15 | HUG HUG across 36x15"],
  ["HORIZONTAL", "layoutSizingHorizontal", "FIXED", "FILL FIXED along 100x40 [height width] | FILL FIXED along 130x40 [height width]", "FIXED FIXED along 40x40 | FILL FIXED along 100x40 [height width]"],
  ["HORIZONTAL", "layoutSizingHorizontal", "HUG", "FILL HUG along 100x15 [height width] | FILL HUG along 130x15 [height width]", "HUG HUG along 36x15 | FILL HUG along 100x15 [height width]"],
  ["VERTICAL", "layoutSizingVertical", "FIXED", "FIXED FILL along 40x90 [height width] | FIXED FILL along 40x120 [height width]", "FIXED FIXED along 40x40 | FIXED FILL along 40x90 [height width]"],
  ["VERTICAL", "layoutSizingVertical", "HUG", "HUG FILL along 36x90 [height width] | HUG FILL along 36x120 [height width]", "HUG HUG along 36x15 | HUG FILL along 36x90 [height width]"],
  ["HORIZONTAL", "layoutSizingVertical", "FIXED", "FIXED FILL across 40x90 [height width] | FIXED FILL across 40x120 [height width]", "FIXED FIXED across 40x40 | FIXED FILL across 40x90 [height width]"],
  ["HORIZONTAL", "layoutSizingVertical", "HUG", "HUG FILL across 36x90 [height width] | HUG FILL across 36x120 [height width]", "HUG HUG across 36x15 | HUG FILL across 36x90 [height width]"],
];
test.each(LET_GO)("in a %s row, a copy whose %s fills it, of a part that is %s, goes on filling it once it is let go of, unless it was told not to before", (layoutMode, way, how, shown, hidden) => {
  const one = filling(layoutMode, way, how);
  one.n.removeOverrides();
  const out = [saysFill(one.n)];
  one.card.resize(130, 120);
  expect([...out, saysFill(one.n)].join(" | ")).toBe(shown);
  const two = filling(layoutMode, way, how).n;
  two.visible = false;
  two.removeOverrides();
  const then = [saysFill(two)];
  two.visible = true;
  expect([...then, saysFill(two)].join(" | ")).toBe(hidden);
  for (const visible of [true, false]) {
    const { n } = filling(layoutMode, way, how);
    n.visible = visible;
    n.layoutAlign = "INHERIT";
    n.layoutGrow = 0;
    n.removeOverrides();
    n.visible = true;
    expect(saysFill(n)).toBe(how === "FIXED" ? "FIXED FIXED 40x40" : "HUG HUG 36x15");
    // Told to fill it then, it does so for good. Hidden, it has sizes of its own only once it is shown.
    n.visible = visible;
    n[way] = "FILL";
    const { said, size, listed, along } = itsWay(layoutMode, way, how);
    if (!visible) expect(saysFill(n)).toBe(said("FIXED", along, how === "FIXED" ? "40x40" : "36x15", ...listed()));
    n.visible = true;
    expect(saysFill(n)).toBe(said("FILL", along, size, ...listed("height", "width")));
  }
});

test.each(LET_GO.filter(([, , , shown]) => !shown.startsWith("HUG HUG")))("in a %s row, a copy whose %s goes on filling it, of a part that is %s, lists how it resizes only once it was told to fill it while it was hidden", (layoutMode, way, how) => {
  const { said, size, listed, along } = itsWay(layoutMode, way, how);
  const one = filling(layoutMode, way, how).n;
  one.removeOverrides();
  one[along === "along" ? "layoutGrow" : "layoutAlign"] = along === "along" ? 0 : "INHERIT";
  const shown = [saysFill(one)];
  one[way] = "FILL";
  expect([...shown, saysFill(one)]).toEqual([said("FIXED", size, "[height width]"), said("FILL", along, size, "[height width]")]);
  const two = filling(layoutMode, way, how).n;
  two.removeOverrides();
  two.visible = false;
  const hidden = [saysFill(two)];
  two[way] = "FILL";
  expect([...hidden, saysFill(two)]).toEqual([said(how, along, size, "[height width]"), said("FIXED", along, size, ...listed("height", "width"))]);
});

test.each([
  ["goes on filling its row when the page is opened again", {}, "FILL FIXED across 100x40 [height width]"],
  // Figma did so once in the evening of 25 December, to a hidden one that the plugin had let go of. What makes it do so is not known.
  ["may have forgotten that it fills its row", { forgets: true }, "FIXED FIXED 40x40 [height width]"],
])("a copy that was let go of while it was hidden %s", async (_, options, said) => {
  Object.assign(globalThis, { figma: standIn(options).figma });
  const opened = async (hidden: boolean) => {
    const { n } = filling("VERTICAL", "layoutSizingHorizontal", "FIXED");
    n.visible = !hidden;
    n.removeOverrides();
    n.visible = true;
    await figma.setCurrentPageAsync(figma.currentPage);
    return saysFill(n);
  };
  expect([await opened(true), await opened(false)]).toEqual([said, "FILL FIXED across 100x40 [height width]"]);
});

test("a hidden copy that fills its row along it goes on doing so when that turns", () => {
  const { card, n } = filling("HORIZONTAL", "layoutSizingHorizontal", "FIXED");
  n.visible = false;
  card.layoutMode = "VERTICAL";
  expect([n.layoutGrow, n.layoutAlign, n.width, n.height]).toEqual([1, "INHERIT", 100, 40]);
});

/** Where something 36 wide starts that is kept to a side of a card 300 wide, and how wide it is: as it is put 10 from the right, as it grows to 60, as the card grows to 340, shown if it was hidden, and as small as before. */
test.each([
  ["a copy", "MIN", "shown", "254 36 | 254 60 | 254 60 | 254 36"], ["a copy", "CENTER", "shown", "254 36 | 242 60 | 262 60 | 274 36"], ["a copy", "MAX", "shown", "254 36 | 230 60 | 270 60 | 294 36"],
  ["a copy", "MIN", "hidden", "254 36 | 254 60 | 254 60 | 254 60 | 254 36"], ["a copy", "CENTER", "hidden", "254 36 | 254 60 | 274 60 | 274 60 | 286 36"], ["a copy", "MAX", "hidden", "254 36 | 254 60 | 294 60 | 294 60 | 318 36"],
  ["a box", "MIN", "hidden", "254 36 | 254 36 | 254 36 | 254 60 | 254 36"], ["a box", "CENTER", "hidden", "254 36 | 254 36 | 274 36 | 262 60 | 274 36"], ["a box", "MAX", "hidden", "254 36 | 254 36 | 294 36 | 270 60 | 294 36"],
])("%s kept to %s, %s, grows with what it holds", (kind, pin, how, said) => {
  for (const [at, size] of [["x", "width"], ["y", "height"]]) {
    const card = Object.assign(make("Frame"), { layoutMode: "HORIZONTAL" });
    card.resize(300, 300);
    const holds = row(make(kind === "a copy" ? "Component" : "Frame"));
    const held = block(holds, 36, 36);
    const n = kind === "a copy" ? holds.createInstance() : holds;
    card.appendChild(n);
    Object.assign(n, { layoutPositioning: "ABSOLUTE", constraints: { horizontal: pin, vertical: pin } });
    n[at] = 254;
    n.visible = how === "shown";
    const out: string[] = [];
    const says = () => void out.push(`${n[at]} ${n[size]}`);
    says();
    held.resize(60, 60);
    says();
    card.resize(340, 340);
    says();
    if (how === "hidden") {
      n.visible = true;
      says();
    }
    held.resize(36, 36);
    says();
    expect(out.join(" | ")).toBe(said);
  }
});

const PINS = [["MIN", 0], ["CENTER", 20], ["MAX", 40]] as const;
/** Puts something out of the row of a card 300 by 300, kept to a side of it or its middle. */
const outOfRow = (n: Any, pin: string, x = 100, y = 80) => {
  const card = Object.assign(make("Frame"), { layoutMode: "HORIZONTAL" });
  card.resize(300, 300);
  card.appendChild(n);
  Object.assign(n, { layoutPositioning: "ABSOLUTE", constraints: { horizontal: pin, vertical: pin } });
  Object.assign(n, { x, y });
  return card;
};
/** Where it is and how large, to a hundredth. */
const stands = (n: Any) => box(n).map((v) => Math.round(v * 100) / 100);
const LINED = [["LEFT", "TOP"], ["CENTER", "CENTER"], ["RIGHT", "BOTTOM"]] as const;
/** How far words that were so large start from where they did, by where they are lined up. Their middle stays on a whole point. */
const goes = (lined: string, was: number, is: number) => (/RIGHT|BOTTOM/.test(lined) ? was - is : lined === "CENTER" ? Math.floor(was / 2) - Math.floor(is / 2) : 0);

test.each(LINED.flatMap(([across, down]) => PINS.map(([pin, by]) => [across, down, pin, by] as const)))("words out of the row, lined up %s and %s, grow away from there, kept to its %s or not, whatever makes them larger, shown or hidden", async (textAlignHorizontal, textAlignVertical, pin, by) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const size = numbered(12);
  const sized = (to: number) => size.setValueForMode(Object.keys(size.valuesByMode)[0], to);
  const [style, other] = [figma.createTextStyle(), figma.createTextStyle()] as Any[];
  other.fontSize = 17;
  const larger: ((n: Any) => unknown)[] = [(n) => void (n.characters = "Words and more"), (n) => void (n.fontSize = 13), (n) => n.setTextStyleIdAsync(other.id), () => sized(13), () => void (style.fontSize = 15)];
  for (const grow of larger) for (const visible of [true, false]) {
    sized(12);
    style.setBoundVariable("fontSize", size);
    const n = Object.assign(make("Text"), { characters: "Words", textAlignHorizontal, textAlignVertical });
    await n.setTextStyleIdAsync(style.id);
    const card = outOfRow(n, pin, 100.2, 80.2);
    n.visible = visible;
    expect(stands(n)).toEqual([100.2, 80.2, 36, 15]);
    await grow(n);
    const [x, y, width, height] = stands(n);
    expect(width).toBeGreaterThan(36);
    expect([x, y]).toEqual([100.2 + goes(textAlignHorizontal, 36, width), 80.2 + goes(textAlignVertical, 15, height)].map((v) => Math.round(v * 100) / 100));
    n.visible = true;
    expect(stands(n)).toEqual([x, y, width, height]);
    card.resize(340, 340);
    expect(stands(n)).toEqual([x + by, y + by, width, height].map((v) => Math.round(v * 100) / 100));
  }
});

test("the middle of words stays on a whole point, so it can be half a point off", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const n = Object.assign(make("Text"), { characters: "Words", textAlignHorizontal: "CENTER", textAlignVertical: "CENTER" });
  outOfRow(n, "MIN");
  const out = [13, 14, 15, 17, 20, 24].map((size) => (void (n.fontSize = size), stands(n)));
  n.characters = "Wor";
  // The heights are those of Inter, and with them how far each goes down.
  expect([...out, stands(n)]).toEqual([[99, 79, 39, 16], [97, 79, 42, 17], [96, 78, 45, 18], [93, 77, 51, 21], [88, 75, 60, 24], [82, 73, 72, 29], [96, 73, 44, 29]]);
});

test.each(LINED.flatMap(([across]) => PINS.map(([pin]) => [across, pin] as const)))("words in a copy that says something else grow away from the %s too, and down, kept to its %s or not", async (textAlignHorizontal, pin) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const style = figma.createTextStyle() as Any;
  const part = make("Component");
  const text = Object.assign(make("Text"), { characters: "Words", textAlignHorizontal });
  part.layoutMode = "HORIZONTAL";
  part.resize(300, 300);
  part.appendChild(text);
  await text.setTextStyleIdAsync(style.id);
  const words = part.addComponentProperty("Words", "TEXT", "Words");
  text.componentPropertyReferences = { characters: words };
  Object.assign(text, { layoutPositioning: "ABSOLUTE", constraints: { horizontal: pin, vertical: pin } });
  Object.assign(text, { x: 100, y: 80 });
  const copy = part.createInstance();
  copy.setProperties({ [words]: "Words here\nand more" });
  expect(stands(copy.children[0])).toEqual([100 + goes(textAlignHorizontal, 36, 72), 80, 72, 30]);
  style.fontSize = 24;
  expect([stands(text), stands(copy.children[0])]).toEqual([[100 + goes(textAlignHorizontal, 36, 72), 80, 72, 29], [100 + goes(textAlignHorizontal, 36, 144), 80, 144, 58]]);
});

test("words that are told to break no longer keep the height they have", async () => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const n = Object.assign(make("Text"), { characters: "Words" });
  n.textAutoResize = "NONE";
  expect(box(n).slice(2)).toEqual([36, 15]);
});

test.each(PINS.flatMap(([pin]) => ["Rectangle", "Frame", "row", "copy"].map((kind) => [kind, pin] as const)))("a %s out of the row, kept to its %s, starts where it did as the size changes that a variable or its part gives it, shown or hidden", (kind, pin) => {
  for (const visible of [true, false]) {
    const size = numbered(20);
    const it = kind === "row" ? row(make("Frame")) : make(kind === "copy" ? "Component" : (kind as "Frame"));
    it.resize(50, 20);
    const n = kind === "copy" ? it.createInstance() : it;
    outOfRow(n, pin);
    n.visible = visible;
    const out = [stands(n)];
    if (kind === "copy") {
      it.resize(90, 40);
      out.push(stands(n));
      it.resize(50, 20);
    }
    it.setBoundVariable("height", size);
    for (const to of [50, 10]) out.push((size.setValueForMode(Object.keys(size.valuesByMode)[0], to), stands(n)));
    // Tied to one that is larger, and untied.
    for (const to of [numbered(60), null]) out.push((n.setBoundVariable("height", to), stands(n)));
    n.visible = true;
    expect([...out, stands(n)]).toEqual([[50, 20], ...(kind === "copy" ? [[90, 40]] : []), [50, 50], [50, 10], [50, 60], [50, 60], [50, 60]].map((is) => [100, 80, ...is]));
  }
});

/** What makes a copy larger whose part is 50 by 20, by 40 across, and by 20 down but for the width a variable gives. */
const LARGER: Record<string, (part: Any) => (copy: Any) => void> = {
  "its part is resized": (part) => () => part.resize(90, 40),
  "a variable makes its part wider": (part) => {
    const size = numbered(50);
    part.setBoundVariable("width", size);
    return () => size.setValueForMode(Object.keys(size.valuesByMode)[0], 90);
  },
  "it gets a larger look": (part) => {
    const other = Object.assign(part.layoutMode === "NONE" ? make("Component") : row(make("Component")), { name: "Look=B" });
    other.resize(90, 40);
    figma.combineAsVariants([Object.assign(part, { name: "Look=A" }), other], figma.currentPage);
    return (copy) => copy.swapComponent(other);
  },
};
test.each(PINS.flatMap(([pin, by]) => Object.keys(LARGER).map((how) => [pin, how, by] as const)))("a copy kept to its %s grows from there as %s, but only one of a row, and not while it is hidden", (pin, how, by) => {
  for (const rows of [false, true]) for (const visible of [true, false]) {
    const part = rows ? row(make("Component")) : make("Component");
    part.resize(50, 20);
    const larger = LARGER[how](part);
    const n = part.createInstance();
    outOfRow(n, pin);
    n.visible = visible;
    larger(n);
    const down = how.startsWith("a variable") ? 0 : 20;
    const is = rows && visible ? [100 - by, 80 - (by * down) / 40, 90, 20 + down] : [100, 80, 90, 20 + down];
    expect([rows, visible, ...stands(n)]).toEqual([rows, visible, ...is]);
    n.visible = true;
    expect(stands(n)).toEqual(is);
  }
});

/** A copy of a part that says "Words" in letters of 12, out of the row of a card at 100 and 80, kept to its middle or its far side: what it is as each of these is done. */
const HIDDEN: Record<string, (n: Any, at: { style: Any; look: Any; words: string }) => void> = {
  hide: (n) => void (n.visible = false), show: (n) => void (n.visible = true), "other words": (n, { words }) => n.setProperties({ [words]: "Words here" }), padding: (n) => void Object.assign(n, { paddingLeft: 20, paddingTop: 12 }),
  larger: (_, { style }) => void (style.fontSize = 24), smaller: (_, { style }) => void (style.fontSize = 12), "a larger look": (n, { look }) => n.swapComponent(look),
};
test.each<[string, string, string]>([
  // Hidden, it is as large as its part is by now, and starts where it did.
  ["hide, larger, show", "CENTER", "100 80 36x15 | 100 80 72x29 | 100 80 72x29"], ["hide, larger, show", "MAX", "100 80 36x15 | 100 80 72x29 | 100 80 72x29"],
  ["hide, a larger look, show", "CENTER", "100 80 36x15 | 100 80 144x15 | 100 80 144x15"], ["hide, a larger look, show", "MAX", "100 80 36x15 | 100 80 144x15 | 100 80 144x15"],
  // What it is given of its own counts once it is shown, and it grows from there as it is kept.
  ["hide, other words, show", "CENTER", "100 80 36x15 | 100 80 36x15 | 82 80 72x15"], ["hide, other words, show", "MAX", "100 80 36x15 | 100 80 36x15 | 64 80 72x15"],
  ["hide, other words, larger, show", "CENTER", "100 80 36x15 | 100 80 36x15 | 100 80 72x29 | 64 80 144x29"], ["hide, other words, larger, show", "MAX", "100 80 36x15 | 100 80 36x15 | 100 80 72x29 | 28 80 144x29"],
  ["hide, padding, show", "CENTER", "100 80 36x15 | 100 80 36x15 | 90 74 56x27"], ["hide, padding, show", "MAX", "100 80 36x15 | 100 80 36x15 | 80 68 56x27"],
  // One that was laid out with something of its own stays as large as it was until it is again.
  ["other words, hide, larger, smaller, show", "CENTER", "82 80 72x15 | 82 80 72x15 | 82 80 72x15 | 82 80 72x15 | 82 80 72x15"], ["other words, hide, larger, smaller, show", "MAX", "64 80 72x15 | 64 80 72x15 | 64 80 72x15 | 64 80 72x15 | 64 80 72x15"],
  ["padding, hide, larger, smaller, show", "CENTER", "90 74 56x27 | 90 74 56x27 | 90 74 56x27 | 90 74 56x27 | 90 74 56x27"], ["padding, hide, larger, smaller, show", "MAX", "80 68 56x27 | 80 68 56x27 | 80 68 56x27 | 80 68 56x27 | 80 68 56x27"],
])("a hidden copy follows its part at once, but what is its own only once it is shown: %s, kept to its %s", async (steps, pin, said) => {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const style = figma.createTextStyle() as Any;
  const looks = ["Words", "Words here and there"].map((characters, i) => {
    const look = Object.assign(row(make("Component")), { name: `Theme=${i}` });
    look.appendChild(Object.assign(make("Text"), { characters }));
    return look;
  });
  for (const look of looks) await look.children[0].setTextStyleIdAsync(style.id);
  const words = (figma.combineAsVariants(looks, figma.currentPage) as Any).addComponentProperty("Words", "TEXT", "Words");
  looks[0].children[0].componentPropertyReferences = { characters: words };
  const n = looks[0].createInstance();
  outOfRow(n, pin);
  const out = steps.split(", ").map((step) => {
    HIDDEN[step](n, { style, look: looks[1], words });
    const [x, y, width, height] = stands(n);
    return `${x} ${y} ${width}x${height}`;
  });
  expect(out.join(" | ")).toBe(said);
});
