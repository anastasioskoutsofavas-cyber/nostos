// Nobody is in the file and the code changes, again and again: nothing of that may read as a person's doing. What does
// is kept from the code from then on, so one false reading is a value the drawing never gets again.
import { expect, test, vi } from "vitest";
import { checkKit, type Kit, type Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { inStates, smallKit } from "../../test/skill/small-kit.ts";
import { standIn } from "./figma.ts";
import { kits } from "./random-kits.ts";
import { box, plain, red, ring, withIn, words } from "./small.ts";

vi.setConfig({ testTimeout: 120_000 }); // only for what hangs: a slow computer needs its time

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
/** Draws the kits one after another where nobody is: what a plan took for a person's doing, and what a Draw left to do. */
async function wrong(all: Iterable<Kit>, fonts?: string[], after = () => {}) {
  const file = standIn(fonts && { fonts });
  (globalThis as Any).figma = file.figma;
  const said: string[] = [];
  for (const [i, kit] of [...all].entries()) {
    expect(checkKit(kit), `kit ${i} is a good one`).toEqual([]);
    file.again();
    said.push(...(await plan(kit)).filter((c) => c.what === "by hand" || c.what === "yours").map((c) => `before kit ${i}: ${c.says}`));
    file.again();
    await draw(kit);
    file.again();
    said.push(...(await plan(kit)).filter((c) => c.what !== "gone").map((c) => `after kit ${i}: ${c.says}`));
    said.push(...(figma.root.children[0] as Any).findAll((n: Any) => n.relativeTransform && (n.relativeTransform[0][0] < 0 || n.relativeTransform[1][1] < 0)).map((n: Any) => `after kit ${i}: ${keyOf(n)} is turned over`));
    after();
  }
  return said;
}

test("a layer the code drops, or has again, while the others change places is no one's new order", async () => {
  expect(await wrong([withIn([words, box("dot"), box("line")]), withIn([box("dot"), words]), withIn([words, box("line"), box("dot")])])).toEqual([]);
});

test("a ring whose line gets thicker stands as far from its part as before, and wasn't moved by anyone", async () => {
  expect(await wrong([withIn([words, ring(plain(1), 2)]), withIn([words, ring(plain(3), 2)]), withIn([words, ring(plain(2), 4)])])).toEqual([]);
  const it = at("label/Theme=Light/ring");
  expect([it.x, it.y, it.width - it.parent.width]).toEqual([-6, -6, 12]);
});

test("a number that becomes words, and a number again, leaves all that was tied to it to the code", async () => {
  const space = "Size and type/space/2";
  const tied = { value: 8, tie: space };
  const shadow = { x: plain(0), y: tied, blur: tied, spread: plain(0), colour: red };
  const with8 = withIn([{ ...box("dot"), fields: { width: tied, height: tied, cornerRadius: tied, strokeWeight: tied }, strokes: [red], shadows: [shadow] }, words], (k) => void (k.textStyles[0].fields.fontSize = tied));
  const without = withIn([{ ...box("dot"), strokes: [red] }, words], (k) => {
    Object.assign(k.variables.find((v) => v.key === space)!, { type: "STRING", value: "some", scopes: [] });
    for (const c of k.components) for (const v of c.variants) delete v.tree.fields.paddingLeft;
  });
  expect(await wrong([with8, without, with8])).toEqual([]);
});

test("words that were a property's and are the look's own now, underlined, are so after one Draw", async () => {
  const own = withIn([{ ...words, prop: undefined, words: "Off", fields: { textDecoration: plain("UNDERLINE") } }], (k) => {
    k.components[0].props = [];
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
  });
  expect(await wrong([withIn([words]), own])).toEqual([]);
  expect(at("label/Theme=Light/words").textDecoration).toBe("UNDERLINE");
});

test("a copy that the code gives another look, as that part's looks get a property more or lose it, was swapped by no one", async () => {
  /** What shows a label shows its last look, and not its first. */
  const showsLast = (k: Kit) => {
    const show = (l: Layer) => {
      if (l.of === "label") l.look = { ...k.components[0].variants.at(-1)!.look, Theme: l.look!.Theme };
      [...(l.layers ?? []), ...Object.values(l.slots ?? {}).flat()].forEach(show);
    };
    for (const { tree } of [...k.components[1].variants, ...k.examples]) show(tree);
    return k;
  };
  const states = inStates(smallKit());
  const sized = inStates(states, ["Small"], "Size");
  expect(await wrong([states, showsLast(sized), states])).toEqual([]);
});

/** The small kit with a font's token, that its text style is in or not. */
const inFont = (font: string, tied: boolean, weight = 400) => withIn([words], (k) => {
  k.variables.push(
    { key: "Size and type/font", collection: "Size and type", name: "font", type: "STRING", value: font, css: "--font", code: font, from: "--font", about: "", scopes: ["FONT_FAMILY"] },
    { key: "Size and type/weight", collection: "Size and type", name: "weight", type: "FLOAT", value: weight, css: "--weight", code: weight, from: "--weight", about: "", scopes: ["FONT_WEIGHT"] },
  );
  if (tied) Object.assign(k.textStyles[0].fields, { fontFamily: { value: font, tie: "Size and type/font" }, fontWeight: { value: weight, tie: "Size and type/weight" } });
});

/** How wide a line is, side by side. */
const sidesOf = (n: Any) => ["Top", "Right", "Bottom", "Left"].map((side) => n[`stroke${side}Weight`]);
const lined = (fields: Layer["fields"]) => withIn([{ ...box("dot"), strokes: [red], fields: { ...box("dot").fields, ...fields } }]);
test.each<[string, Layer["fields"], number[]]>([
  ["at its top", { strokeTopWeight: plain(1) }, [1, 0, 0, 0]],
  ["at its left", { strokeLeftWeight: plain(1) }, [0, 0, 0, 1]],
  ["at its right and its bottom", { strokeRightWeight: plain(1), strokeBottomWeight: plain(3) }, [0, 1, 3, 0]],
  ["at its top, from a token", { strokeTopWeight: { value: 8, tie: "Size and type/space/2" } }, [8, 0, 0, 0]],
])("a line only %s is there from the first drawing on, and comes and goes with the code", async (_, fields, sides) => {
  expect(await wrong([lined(fields)])).toEqual([]);
  expect(sidesOf(at("label/Theme=Light/dot"))).toEqual(sides);
  expect(await wrong([lined({}), lined(fields), lined({ strokeWeight: plain(2) }), lined(fields)])).toEqual([]);
  expect(sidesOf(at("label/Theme=Light/dot"))).toEqual(sides);
});

const FILL = { layoutSizingHorizontal: { value: "FILL", plain: "layout" } };
/** Each fills what it is in, which is 90 wide, or for the copy 300 with a slot of 100 beside it. */
test.each<[string, (hidden: boolean) => Kit, string]>([
  ["a box", (hidden) => wide([{ ...box("dot"), fields: { height: plain(8), ...FILL }, ...(hidden && { hidden }) }]), "label/Theme=Light/dot"],
  ["a text", (hidden) => wide([{ ...words, prop: undefined, fields: { ...FILL }, ...(hidden && { hidden }) }]), "label/Theme=Light/words"],
  ["a copy", (hidden) => withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => {
    tree.fields.width = plain(300);
    Object.assign(tree.layers![0], { fields: { ...FILL }, ...(hidden && { hidden }) });
  })), "card/Theme=Light/label"],
])("%s that the code hides fills its row all the same, once it is shown", async (_, that, key) => {
  expect(await wrong([that(true)])).toEqual([]);
  expect(at(key).visible).toBe(false);
  at(key).visible = true;
  expect([at(key).layoutSizingHorizontal, at(key).layoutSizingVertical, at(key).width]).toEqual(["FILL", key.endsWith("dot") ? "FIXED" : "HUG", key.startsWith("card") ? 300 - 100 : 90]);
  expect(await wrong([that(false), that(true), that(false)])).toEqual([]);
  expect([at(key).layoutSizingHorizontal, at(key).layoutSizingVertical]).toEqual(["FILL", key.endsWith("dot") ? "FIXED" : "HUG"]);
});
test.each<[string, Layer, Layer, unknown[]]>([
  ["words that fill their row from now on", { ...words, fields: {} }, { ...words, fields: { ...FILL } }, ["FILL", "HUG", 90, "HEIGHT"]],
  ["words that are as wide as they are again", { ...words, fields: { ...FILL } }, { ...words, fields: {} }, ["HUG", "HUG", 26, "WIDTH_AND_HEIGHT"]],
  ["words of a given width", { ...words, fields: { ...FILL } }, { ...words, fields: { width: plain(30) } }, ["FIXED", "HUG", 30, "HEIGHT"]],
  ["a box of a given width", { ...box("words"), fields: { height: plain(8), ...FILL } }, { ...box("words"), fields: { height: plain(8), width: plain(30) } }, ["FIXED", "FIXED", 30, undefined]],
  ["a box that fills its row from now on", { ...box("words"), fields: { height: plain(8), width: plain(30) } }, { ...box("words"), fields: { height: plain(9), ...FILL } }, ["FILL", "FIXED", 90, undefined]],
  ["a box in place of words", { ...words, fields: { ...FILL } }, { ...box("words"), fields: { height: plain(9), ...FILL } }, ["FILL", "FIXED", 90, undefined]],
])("hidden all along: %s", async (_, one, other, sizes) => {
  const hidden = (l: Layer) => wide([{ ...l, prop: undefined, hidden: true }]);
  expect(await wrong([hidden(one), hidden(other)])).toEqual([]);
  const it = at("label/Theme=Light/words");
  it.visible = true;
  expect([it.layoutSizingHorizontal, it.layoutSizingVertical, Math.round(it.width * 10) / 10, it.textAutoResize]).toEqual(sizes);
});
/** The small kit whose Label is 90 wide with nothing round what it holds. */
function wide(layers: Layer[]) {
  return withIn(layers, (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields = { width: plain(90) })));
}

test.each<[string, Layer, Layer]>([
  ["an empty box that fills its row, and then holds things in a row", { ...box("dot"), fields: { height: plain(8), ...FILL } }, { ...box("dot"), fields: { height: plain(8), width: plain(50), layoutMode: plain("HORIZONTAL") } }],
  ["a box as wide as what it holds, and then a slot", { ...box("dot"), fields: {}, layers: [box("inside")] }, { ...box("dot"), kind: "slot", prop: "Dot", fields: { width: plain(50), layoutMode: plain("HORIZONTAL") } }],
])("%s of a given width: nobody gave it that", async (_, one, other) => {
  const slotted = (l: Layer) => withIn([l], (k) => void (l.prop && k.components[0].props.push({ name: l.prop, kind: "SLOT", offers: [] })));
  expect(await wrong([slotted(one), slotted(other), slotted(one)])).toEqual([]);
});

test("a row that becomes a column, and a row again, leaves what is in it as high as the code has it", async () => {
  // In the column its words stand on one line and are just as high as it. In the row they break.
  const side: Layer = { ...box("side"), fields: { height: plain(20), ...FILL }, layers: [{ ...words, prop: undefined, words: "One two", fields: { ...FILL } }] };
  const turned = (way: string) => withIn([side, box("dot", 70)], (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields = { width: plain(90), layoutMode: plain(way) })));
  expect(await wrong([turned("VERTICAL"), turned("HORIZONTAL")])).toEqual([]);
  const it = at("label/Theme=Light/side");
  expect([it.width, it.height, it.layoutSizingHorizontal, it.layoutSizingVertical]).toEqual([20, 20, "FILL", "FIXED"]);
  expect(await wrong([turned("HORIZONTAL"), turned("VERTICAL"), turned("HORIZONTAL")])).toEqual([]);
});

test.each([false, true])("what fills a row that turns into a column is as the code has it in each, hidden: %s", async (hidden) => {
  const its = (way: string): Layer[] => [
    { ...words, prop: undefined, words: "One two", hidden, fields: { ...FILL } },
    { ...box("line"), hidden, fields: { height: plain(6), ...FILL } },
    { ...box("dot"), hidden, fields: way === "VERTICAL" ? { width: plain(20), height: plain(20) } : { height: plain(20), ...FILL } },
  ];
  const turned = (way: string) => withIn(its(way), (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields = { width: plain(90), height: plain(120), layoutMode: plain(way) })));
  // Once they are shown, they are as in a file that was drawn from that code alone.
  const shown = () => ["words", "line", "dot"].map((name) => {
    const n = at(`label/Theme=Light/${name}`);
    n.visible = true;
    return n;
  }).map((n) => [n.layoutSizingHorizontal, n.layoutSizingVertical, n.width, n.height, n.textAutoResize]);
  for (const [first, then] of [["HORIZONTAL", "VERTICAL"], ["VERTICAL", "HORIZONTAL"]]) {
    expect(await wrong([turned(then)])).toEqual([]);
    const alone = shown();
    expect(await wrong([turned(first), turned(then)])).toEqual([]);
    expect(shown()).toEqual(alone);
  }
});

test("words that were given no height by a column that is full get their width all the same", async () => {
  const full = (way: string, fields: Layer["fields"]) => withIn([{ ...words, fields }], (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields = { width: plain(90), height: plain(10), paddingTop: plain(5), paddingBottom: plain(5), layoutMode: plain(way) })));
  expect(await wrong([full("HORIZONTAL", { ...FILL }), full("VERTICAL", { width: plain(60) })])).toEqual([]);
  expect(at("label/Theme=Light/words").width).toBe(60);
});

test("a font's token that changes as the text styles leave it stops nothing, and nor does its weight's", async () => {
  expect(await wrong([inFont("Inter", true), inFont("JetBrains Mono", false)])).toEqual([]);
  expect(await wrong([inFont("Inter", true), inFont("Inter", false, 700)])).toEqual([]);
  expect(await wrong([inFont("Inter", true), inFont("JetBrains Mono", true, 700), inFont("Inter", true, 400)])).toEqual([]);
});

test("a font's token that names a font this computer lacks, with a style still in it, is said before anything is written", async () => {
  const file = standIn();
  (globalThis as Any).figma = file.figma;
  await draw(inFont("Inter", true));
  file.again();
  const [font] = (await figma.variables.getLocalVariablesAsync()).filter((v) => keyOf(v) === "Size and type/font");
  await expect(draw(inFont("Comic Neue", false))).rejects.toThrow(/^Figma can't find Comic Neue, .*Body.*Nothing was drawn\.$/);
  expect(Object.values(font.valuesByMode)).toEqual(["Inter"]);
});

const at = (key: string) => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);
const rule = (fields: Record<string, number>, line?: number) => withIn([words, { name: "rule", kind: "frame", fields: { layoutMode: plain("HORIZONTAL"), ...Object.fromEntries(Object.entries(fields).map(([f, v]) => [f, plain(v)])), ...(line && { strokeTopWeight: plain(line) }) }, fills: [red], ...(line && { strokes: [red] }) }]);

test.each<[string, Kit, Kit, [number, number]]>([
  ["a smaller least and a smaller size", rule({ width: 100, minWidth: 80, height: 8 }), rule({ width: 60, minWidth: 40, height: 8 }), [60, 8]],
  ["a larger most and a larger size", rule({ width: 50, maxWidth: 60, height: 8 }), rule({ width: 100, maxWidth: 200, height: 8 }), [100, 8]],
  ["less padding and a smaller size", rule({ width: 40, paddingLeft: 20, paddingRight: 20, height: 8 }), rule({ width: 10, paddingLeft: 5, paddingRight: 5, height: 8 }), [10, 8]],
  ["a thinner line and the size it takes", rule({ width: 40, height: 4 }, 4), rule({ width: 40, height: 1 }, 1), [40, 1]],
])("a box that gets %s is as the code has it after one Draw", async (_, before, after, size) => {
  expect(await wrong([before, after])).toEqual([]);
  const it = at("label/Theme=Light/rule");
  expect([it.width, it.height]).toEqual(size);
});

test("a box whose size and padding have tokens that get smaller together is as small as the code has it after one Draw", async () => {
  const icon = (size: number, space: number) => {
    const tied = (name: string, value: number) => ({ value, tie: `Size and type/${name}` });
    const fields = { layoutMode: plain("HORIZONTAL"), width: tied("icon", size), height: tied("icon", size), ...Object.fromEntries(["Left", "Right", "Top", "Bottom"].map((side) => [`padding${side}`, tied("room", space)])) };
    return withIn([words, { name: "icon", kind: "frame", fields, fills: [red] }], (k) => void k.variables.push(token("icon", size), token("room", space)));
  };
  expect(await wrong([icon(40, 12), icon(20, 4)])).toEqual([]);
  const it = at("label/Theme=Light/icon");
  expect([it.width, it.height, Boolean(it.boundVariables.width), Boolean(it.boundVariables.height)]).toEqual([20, 20, true, true]);
});

test("a box that can't be as small as the code has it, for its padding or its least size, is as small as it can be", async () => {
  const low = (height: number, padding: number) => rule({ width: 20, minWidth: 60, height, paddingTop: padding, paddingBottom: padding });
  expect(await wrong([low(10, 6), low(11, 6), low(11, 7), low(11, 2)])).toEqual([]);
  const it = at("label/Theme=Light/rule");
  expect([it.width, it.height]).toEqual([60, 11]);
  // Nor did anyone give it that where it is a drawing by then.
  const drawing = withIn([words, { name: "rule", kind: "shape", fields: { width: plain(16), height: plain(16) }, fills: [red], path: '<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" width="16" height="16"><path d="M2 2h9v9z"></path></svg>' }]);
  expect(await wrong([low(10, 6), drawing])).toEqual([]);
});

test("a dot less than half a pixel off is where the code has it, and was so whatever the code says next", async () => {
  const dot = (across: Layer["fields"]) => withIn([{ ...box("dot"), place: "own", fields: { ...across, top: plain(-3), width: plain(6), height: plain(6) } }], (k) => k.components[0].variants.forEach((v) => (v.tree.fields.width = plain(40))));
  expect(await wrong([dot({ left: plain(19.6) }), dot({ middleX: plain(3) }), dot({ middleX: plain(0) })])).toEqual([]);
  const { x, width, parent } = at("label/Theme=Light/dot");
  expect(x + width / 2 - parent.width / 2).toBe(0);
});

test("a copy that shows another look, which has a width of its own, was resized by no one", async () => {
  const showing = (Theme: "Light" | "Dark", fill = false) => withIn([words], (k) => {
    k.components[0].variants[1].tree.fields.width = plain(120);
    const copy = k.components[1].variants[0].tree.layers![0];
    copy.look = { Theme };
    if (fill) copy.fields.layoutSizingHorizontal = { value: "FILL", plain: "layout" };
  });
  expect(await wrong([showing("Light", true), showing("Light"), showing("Dark"), showing("Light")])).toEqual([]);
});

test("a copy the code drops and has again is as wide as its part, though it filled its row before", async () => {
  const card = (how: "fills" | "gone" | "hugs") => withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => {
    tree.fields.width = plain(300);
    if (how === "fills") tree.layers![0].fields.layoutSizingHorizontal = plain("FILL");
    if (how === "gone") tree.layers!.shift();
  }));
  expect(await wrong([card("fills"), card("gone"), card("hugs")])).toEqual([]);
  const it = at("card/Theme=Light/label");
  expect([it.layoutSizingHorizontal, it.width]).toEqual(["HUG", at("label/Theme=Light").width]);
});

const token = (name: string, value: number): Kit["variables"][number] => ({ key: `Size and type/${name}`, collection: "Size and type", name, type: "FLOAT", value, css: `--${name}`, code: `${value}px`, from: `--${name}`, about: "", scopes: ["WIDTH_HEIGHT"] });

test("a box that turns while its width's token goes, and turns back with it, is as wide as that", async () => {
  const label = (layoutMode: "VERTICAL" | "HORIZONTAL", size: Layer["fields"]) => withIn([words], (k) => {
    k.variables.push(token("wide", 64));
    k.components[0].variants.forEach(({ tree }) => void Object.assign(tree.fields, { layoutMode: plain(layoutMode), ...size }));
  });
  const width = { value: 64, tie: "Size and type/wide" };
  const ties: unknown[] = [];
  expect(await wrong([label("VERTICAL", { width }), label("HORIZONTAL", {}), label("VERTICAL", { width, height: plain(70) })], undefined, () => void ties.push(Boolean(at("label/Theme=Light").boundVariables.width)))).toEqual([]);
  expect(ties).toEqual([true, false, true]);
  expect(at("label/Theme=Light").width).toBe(64);
});

test.each<[string, Layer["fields"], number]>([["least", { minWidth: plain(290) }, 290], ["most", { maxWidth: plain(100) }, 100]])("what keeps to both sides of its box, but for the %s it may be, is as the code has it", async (_, size, wide) => {
  const bar: Layer = { ...box("bar"), place: "own", fields: { left: plain(10), right: plain(20), top: plain(0), height: plain(4), ...size } };
  const label = (width: number) => withIn([words, bar], (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields.width = plain(width))));
  expect(await wrong([label(300), label(280), label(300)])).toEqual([]);
  const it = at("label/Theme=Light/bar");
  expect([it.x, it.width]).toEqual([10, wide]);
});

test.each([["got", [300, 25, 28, 300]], ["is", [25, 24]]])("what keeps to both sides of a box that %s too narrow for that is as good as gone, and there is no more to do", async (_, widths) => {
  const bar: Layer = { ...box("bar"), place: "own", fields: { left: plain(10), right: plain(20), top: plain(0), height: plain(4) } };
  const label = (width: number) => withIn([words, bar], (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fields.width = plain(width))));
  expect(await wrong(widths.map(label))).toEqual([]);
  const it = at("label/Theme=Light/bar");
  expect(it.x).toBe(10);
  expect(it.width).toBeCloseTo(Math.max(widths.at(-1)! - 30, 0), 1);
});

// As soon as a copy has one size of its own, Figma keeps both as they are, whatever its part gets.
const FILLS: Partial<Layer> = { fields: { layoutSizingHorizontal: plain("FILL") } };
test.each<[string, Partial<Layer>[], number | null]>([
  ["fills its row", [FILLS], 200],
  ["filled its row", [FILLS, {}], null],
  ["keeps to both sides, out of its row", [{ place: "own", fields: { left: plain(10), right: plain(20), top: plain(0) } }], 270],
  ["kept to both sides, out of its row", [{ place: "own", fields: { left: plain(10), right: plain(20), top: plain(0) } }, { place: "own", fields: { left: plain(10), top: plain(0) } }], null],
])("a copy that %s is as large as its part, whatever size the code gives that", async (_, stands, width) => {
  const card = (stand: Partial<Layer>, size: Layer["fields"]) => withIn([words], (k) => {
    k.variables.push(token("wide", Number(size.width?.value ?? 1)), token("high", Number(size.height?.value ?? 1)));
    k.components[0].variants.forEach(({ tree }) => void Object.assign(tree.fields, size));
    k.components[1].variants.forEach(({ tree }) => {
      tree.fields.width = plain(300);
      Object.assign(tree.layers![0], stand);
    });
  });
  const tied = (width: number, height: number) => ({ width: { value: width, tie: "Size and type/wide" }, height: { value: height, tie: "Size and type/high" } });
  const sizes: Layer["fields"][] = [{ width: plain(120), height: plain(40) }, { width: plain(90), height: plain(70) }, { width: plain(90) }, {}, { height: plain(50) }, tied(80, 60), tied(100, 30), {}, tied(100, 30), { width: plain(100), height: plain(30) }, { width: plain(70), height: plain(44) }];
  const [it, part] = ["card/Theme=Light/label", "label/Theme=Light"].map((key) => () => at(key));
  const size = (n: Any) => [width === null ? n.width : width, n.height, width === null ? n.layoutSizingHorizontal : "", n.layoutSizingVertical, n.boundVariables.height?.id];
  let i = 0;
  expect(await wrong([card(stands[0], sizes[0]), ...sizes.map((s) => card(stands.at(-1)!, s))], undefined, () => {
    if (i++) expect(size(it()), `size ${i - 1}`).toEqual(size(part()));
    if (width !== null) expect(it().width).toBe(width);
  })).toEqual([]);
});

test("a copy that fills its row lets go of a token with its part, whatever that gets", async () => {
  const card = (height: Layer["fields"][string], high: number) => withIn([words], (k) => {
    k.variables.push(token("high", high));
    k.components[0].variants.forEach(({ tree }) => void (tree.fields.height = height));
    k.components[1].variants.forEach(({ tree }) => {
      tree.fields.width = plain(300);
      Object.assign(tree.layers![0], FILLS);
    });
  });
  expect(await wrong([card(plain(20), 30), card({ value: 30, tie: "Size and type/high" }, 30), card(plain(30), 30), card(plain(30), 45)])).toEqual([]);
  const it = at("card/Theme=Light/label");
  expect([it.width, it.height, it.boundVariables.height]).toEqual([200, 30, undefined]);
});

test("a copy that keeps to the top and the bottom of its box is as high as they leave it, and as wide as its part", async () => {
  const card = (size: Layer["fields"]) => withIn([words], (k) => {
    k.components[0].variants.forEach(({ tree }) => void Object.assign(tree.fields, size));
    k.components[1].variants.forEach(({ tree }) => {
      tree.fields.height = plain(100);
      Object.assign(tree.layers![0], { place: "own", fields: { left: plain(10), top: plain(5), bottom: plain(15) } });
    });
  });
  const wide: number[] = [];
  expect(await wrong([card({ height: plain(20) }), card({ width: plain(70), height: plain(40) }), card({}), card({ width: plain(50) })], undefined, () => {
    const [it, part] = [at("card/Theme=Light/label"), at("label/Theme=Light")];
    expect([it.y, it.height, it.width, it.layoutSizingHorizontal]).toEqual([5, 80, part.width, part.layoutSizingHorizontal]);
    wide.push(it.width);
  })).toEqual([]);
  expect(wide.slice(1)).toEqual([70, wide[0], 50]);
});

test("words that the code gives a width no longer are as wide as they are, whatever that width's token gets", async () => {
  const label = (wide: number, held: boolean) => withIn([{ ...words, fields: held ? { width: { value: wide, tie: "Size and type/wide" } } : {} }], (k) => void k.variables.push(token("wide", wide)));
  expect(await wrong([label(20, true), label(20, false), label(12, false)])).toEqual([]);
  const it = at("label/Theme=Light/words");
  expect([it.textAutoResize, it.boundVariables.width]).toEqual(["WIDTH_AND_HEIGHT", undefined]);
});

test("words that go to a property the part had before were put on it by the code", async () => {
  const on = (...props: string[]) => withIn(props.map((prop, i) => ({ ...words, name: `text ${i + 2 - props.length}`, prop, words: prop })), (k) => {
    k.components[0].props = props.map((name) => ({ name, kind: "TEXT", default: name }));
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
  });
  expect(await wrong([on("Words", "Hint"), on("Hint"), on("Words")])).toEqual([]);
});

test("a layer the code has again is the code's, whatever its tokens have done to it meanwhile", async () => {
  const its = ring({ value: 1, tie: "Size and type/line" }, 2);
  const line = (value: number, layers: Layer[]) => withIn(layers, (k) => void k.variables.push({ key: "Size and type/line", collection: "Size and type", name: "line", type: "FLOAT", value, css: "--line", code: `${value}px`, from: "--line", about: "", scopes: ["STROKE_FLOAT"] }));
  expect(await wrong([line(1, [words, its]), line(3, [words]), line(3, [words, its])])).toEqual([]);
  const it = at("label/Theme=Dark/ring");
  expect([it.x, it.width - it.parent.width]).toEqual([-5, 10]);
});

test.each(Array.from({ length: 40 }, (_, i) => i))("six kits made at random, one after another: %i", async (seed) => {
  const next = kits(seed);
  expect(await wrong(Array.from({ length: 6 }, next))).toEqual([]);
});
