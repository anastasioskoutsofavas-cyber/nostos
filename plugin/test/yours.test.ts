// What someone changed in the file stays when a kit is drawn again, and is said each time. It is over when the code has it
// too, when they take it back, or when they ask for the code's values.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { type Kit, type Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { inStates } from "../../test/skill/small-kit.ts";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import { yoursOf } from "../src/yours.ts";
import { standIn } from "./figma.ts";
import { blue, box, plain, red, ring, withIn, words } from "./small.ts";

vi.setConfig({ testTimeout: 120_000 }); // only for what hangs: a slow computer needs its time

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let file: ReturnType<typeof standIn>;
const at = (key: string): Any => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);
const LABEL = "label/Theme=Light";
const label = () => at(LABEL);
const variable = async (key: string) => (await figma.variables.getLocalVariablesAsync()).find((v) => keyOf(v) === key) as Any;
const style = async () => (await figma.getLocalTextStylesAsync()).find((s) => keyOf(s) === "style/Body") as Any;
const valueOf = (v: Any) => Object.values(v.valuesByMode)[0] as Any;
const put = (v: Any, value: Any) => v.setValueForMode(Object.keys(v.valuesByMode)[0], value);
const said = async (k: Kit, back = false) => {
  file.again();
  return (await plan(k, { back })).map((c) => `${c.what}: ${c.says}`);
};
const drawn = async (k: Kit, back = false) => {
  file.again();
  await draw(k, { back });
  return said(k);
};
/** The small kit with other values for the Label's own box. */
const boxed = (fields: Layer["fields"], change: (k: Kit) => void = () => {}) => withIn([words], (k) => {
  for (const v of k.components[0].variants) Object.assign(v.tree.fields, fields);
  change(k);
});
const kit = withIn([words]);

beforeEach(() => {
  file = standIn({ fonts: ["Inter Regular", "Inter Bold", "Poppins Regular", "Poppins Bold"] });
  (globalThis as Any).figma = file.figma;
});

test("what someone changed stays, is said each time, and leaves nothing to do", async () => {
  await drawn(kit);
  label().paddingLeft = 12;
  const yours = ["yours: Label, Theme=Light: left padding was changed by hand from space/2 to 12"];
  expect(await said(kit)).toEqual(yours);
  const stamp = at("stamp").characters;
  file.again();
  await draw(kit, { today: "another day" });
  expect([label().paddingLeft, label().boundVariables.paddingLeft, at("stamp").characters]).toEqual([12, undefined, stamp]);
  expect(await said(kit)).toEqual(yours);
  // The other look has the code's, and gets what the code changes.
  expect(at("label/Theme=Dark").boundVariables.paddingLeft).toBeTruthy();
});

test("when the code changed it too, both are said, and theirs stays", async () => {
  await drawn(kit);
  label().paddingLeft = 12;
  const next = boxed({ paddingLeft: plain(16), itemSpacing: plain(5) });
  expect(await said(next)).toEqual([
    "yours: Label, Theme=Light: left padding was changed by hand from space/2 to 12, and in the code to 16",
    "change: Label, Theme=Light: gap goes from 3 to 5",
    "change: Label, Theme=Dark: left padding goes from space/2 to 16",
    "change: Label, Theme=Dark: gap goes from 3 to 5",
  ]);
  expect(await drawn(next)).toEqual(["yours: Label, Theme=Light: left padding was changed by hand from space/2 to 12, and in the code to 16"]);
  expect(["Light", "Dark"].map((t) => [at(`label/Theme=${t}`).paddingLeft, at(`label/Theme=${t}`).itemSpacing])).toEqual([[12, 5], [16, 5]]);
});

test("once the code has it too it is the code's, and the code's next one is drawn", async () => {
  await drawn(kit);
  label().paddingLeft = 12;
  const same = boxed({ paddingLeft: plain(12) });
  expect(await said(same)).toEqual(["change: Label, Theme=Dark: left padding goes from space/2 to 12"]);
  await drawn(same);
  expect(await said(boxed({ paddingLeft: plain(20) }))).toEqual(["change: Label, Theme=Light: left padding goes from 12 to 20", "change: Label, Theme=Dark: left padding goes from 12 to 20"]);
  await drawn(boxed({ paddingLeft: plain(20) }));
  expect(label().paddingLeft).toBe(20);
});

test("once they take it back, what the code has by then is drawn", async () => {
  await drawn(kit);
  label().itemSpacing = 9;
  const next = boxed({ itemSpacing: plain(5) });
  await drawn(next);
  label().itemSpacing = 3;
  expect(await said(next)).toEqual(["change: Label, Theme=Light: gap goes from 3 to 5"]);
  expect(await drawn(next)).toEqual([]);
  expect(label().itemSpacing).toBe(5);
});

test("where they ask for them, the code's values go over it, and then it is the code's again", async () => {
  await drawn(kit);
  label().paddingLeft = 12;
  put(await variable("Colour light/color/brand"), { r: 1, g: 0, b: 0 });
  expect(await said(kit, true)).toEqual(["by hand: color/brand in Colour light was changed by hand from #ffffff to #ff0000", "by hand: Label, Theme=Light: left padding was changed by hand from space/2 to 12"]);
  expect(await drawn(kit, true)).toEqual([]);
  expect([label().boundVariables.paddingLeft?.id, valueOf(await variable("Colour light/color/brand")).g]).toEqual([(await variable("Size and type/space/2")).id, 1]);
});

test("a token someone changed keeps their value, and what is written about it still follows the code", async () => {
  await drawn(kit);
  const brand = await variable("Colour light/color/brand");
  put(brand, { r: 1, g: 0, b: 0 });
  const next = withIn([words], (k) => void Object.assign(k.variables[0], { value: { r: 0, g: 0, b: 1, a: 1 }, code: "#0000ff" }));
  const yours = "yours: color/brand in Colour light was changed by hand from #ffffff to #ff0000, and in the code to #0000ff";
  expect(await said(next)).toEqual([yours, "change: color/brand in Colour light: description is new"]);
  expect(await drawn(next)).toEqual([yours]);
  expect([valueOf(brand).r, brand.description]).toEqual([1, "In code: #0000ff"]);
});

test("a layer someone deleted stays away until they ask for the code's, and one a slot is in is made again", async () => {
  await drawn(withIn([words, box("dot"), box("line")]));
  at(`${LABEL}/dot`).remove();
  at("card/Theme=Light/content").remove();
  const next = withIn([words, box("dot", 12), box("line", 12), box("new")]);
  const yours = "yours: Label, Theme=Light, dot was deleted by hand";
  expect(await said(next)).toEqual([
    yours,
    "change: Label, Theme=Light, line: width goes from 8 to 12",
    "make: Label, Theme=Light, new",
    "change: Label, Theme=Dark, dot: width goes from 8 to 12",
    "change: Label, Theme=Dark, line: width goes from 8 to 12",
    "make: Label, Theme=Dark, new",
    "by hand: Card, Theme=Light, content was deleted by hand",
  ]);
  expect(await drawn(next)).toEqual([yours]);
  expect(label().children.map((n: Any) => n.name)).toEqual(["words", "line", "new"]);
  expect(at("card/Theme=Light/content")).toBeTruthy();
  expect(await said(next, true)).toEqual(["by hand: Label, Theme=Light, dot was deleted by hand"]);
  expect(await drawn(next, true)).toEqual([]);
  expect(label().children.map((n: Any) => n.name)).toEqual(["words", "dot", "line", "new"]);
});

test("what a part can't be drawn without is put back, and said to be", async () => {
  const both = withIn([words, { ...box("bar"), fields: { layoutMode: plain("HORIZONTAL") }, layers: [box("dot")] }]);
  await drawn(both);
  label().layoutMode = "NONE";
  at("label/Theme=Dark").appendChild(at("label/Theme=Dark/bar/dot"));
  expect(await said(both)).toEqual(expect.arrayContaining(["by hand: Label, Theme=Light: direction was changed by hand from horizontal to none", "by hand: Label, Theme=Dark, bar, dot: its place was changed by hand"]));
  await drawn(both);
  expect(label().layoutMode).toBe("HORIZONTAL");
  expect(at("label/Theme=Dark/bar/dot").parent.name).toBe("bar");
  label().layoutMode = "VERTICAL";
  expect(await drawn(both)).toEqual(["yours: Label, Theme=Light: direction was changed by hand from horizontal to vertical"]);
  expect(label().layoutMode).toBe("VERTICAL");
});

test("a layer someone took out of its row stays where they put it, and what the row would have it do is left alone", async () => {
  const filled = (fill: boolean) => withIn([words, { ...box("dot"), fields: { height: plain(8), ...(fill ? { layoutSizingHorizontal: plain("FILL") } : { width: plain(8) }) } }]);
  await drawn(filled(false));
  const dot = at(`${LABEL}/dot`);
  Object.assign(dot, { layoutPositioning: "ABSOLUTE", x: 3, y: -4 });
  // Figma lets nothing fill a row that it isn't in.
  expect(await drawn(filled(true))).toEqual(["yours: Label, Theme=Light, dot: place was changed by hand from in its row to out of its row"]);
  expect([dot.layoutPositioning, dot.x, dot.y, dot.width]).toEqual(["ABSOLUTE", 3, -4, 8]);
  expect(await drawn(filled(true), true)).toEqual([]);
  expect([dot.layoutPositioning, dot.layoutSizingHorizontal]).toEqual(["AUTO", "FILL"]);
});

test("a copy someone gave a part of their own stays that, also where the code fills a slot of it", async () => {
  const filled = (width: number) => withIn([words], (k) => k.components.push({ key: "page", name: "Page", level: "Organisms", about: "", story: "", props: [], variants: (["Light", "Dark"] as const).map((Theme) => ({
    look: { Theme }, size: { width: 200, height: 80 }, texts: 1, picture: "", tree: { name: "page", kind: "frame", fields: {}, layers: [{ name: "card", kind: "copy", of: "card", look: { Theme }, fields: {}, slots: { Content: [box("dot", width)] } }] },
  })) }));
  await drawn(filled(8));
  const theirs = figma.createComponent();
  theirs.name = "Mine";
  at("page/Theme=Light/card").swapComponent(theirs);
  const next = filled(12);
  const yours = "yours: Page, Theme=Light, card: look was changed by hand from card/Theme=Light to a part the code doesn't have";
  expect(await drawn(next)).toEqual([yours]);
  expect(await drawn(next, true)).toEqual([]);
  expect((await at("page/Theme=Light/card").getMainComponentAsync()).name).toBe("Theme=Light");
});

test("what was tied to a token, or in a text style, that someone deleted is nobody's change, and goes to the one that is made again", async () => {
  await drawn(kit);
  for (const thing of [await variable("Size and type/space/2"), await variable("Colour dark/color/brand"), await style()]) thing.remove();
  expect(await said(kit)).toEqual(["make: color/brand in Colour dark", "make: space/2 in Size and type", "make: The text style Body"]);
  expect(await drawn(kit)).toEqual([]);
  const dark = at("label/Theme=Dark");
  expect([dark.boundVariables.paddingLeft.id, dark.fills[0].boundVariables.color.id, dark.children[0].textStyleId]).toEqual([(await variable("Size and type/space/2")).id, (await variable("Colour dark/color/brand")).id, (await style()).id]);
  // A token of their own is their choice as long as it is there.
  const mine = figma.variables.createVariable("mine", (await figma.variables.getLocalVariableCollectionsAsync())[2], "FLOAT");
  label().setBoundVariable("paddingLeft", mine);
  const yours = ["yours: Label, Theme=Light: left padding was changed by hand from space/2 to mine"];
  expect([await said(kit), await drawn(kit)]).toEqual([yours, yours]);
  mine.remove();
  expect(await said(kit)).toEqual(["change: Label, Theme=Light: left padding goes from one that was deleted to space/2"]);
  expect(await drawn(kit)).toEqual([]);
});

test("a token of their own that someone gave a copy is said and stays, also where they deleted the one its part has", async () => {
  await drawn(kit);
  const [space, colours] = await Promise.all(["Size and type/space/2", "Colour light/color/brand"].map(variable));
  const own = (name: string, of: Any, type: "FLOAT" | "COLOR", value: Any) => {
    const v = figma.variables.createVariable(name, of.variableCollectionId, type);
    put(v, value);
    return v;
  };
  const collection = async (v: Any) => ({ variableCollectionId: (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.id === v.variableCollectionId)! });
  const [wide, pink] = [own("mine", await collection(space), "FLOAT", 30), own("pink", await collection(colours), "COLOR", { r: 1, g: 0, b: 0.5, a: 1 })];
  const other = at("card/Theme=Dark/label");
  for (const copy of [at(COPY), other]) copy.setBoundVariable("paddingLeft", wide);
  at(COPY).fills = [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", pink)];
  for (const v of [space, colours]) v.remove();
  const ours = (theme: string, what: string) => `yours: Card, Theme=${theme}, label: ${what} was changed by hand from the part's own to`;
  const yours = [`${ours("Light", "left padding")} mine`, `${ours("Light", "fill")} pink`, `${ours("Dark", "left padding")} mine`];
  expect((await said(kit)).filter((s) => !s.startsWith("make"))).toEqual(yours);
  expect(await drawn(kit)).toEqual(yours);
  expect([at(COPY).paddingLeft, at(COPY).boundVariables.paddingLeft.id, at(COPY).fills[0].boundVariables.color.id, other.paddingLeft]).toEqual([30, wide.id, pink.id, 30]);
  // Deleted, theirs is nobody's choice either.
  wide.remove();
  const goes = (theme: string) => `change: Card, Theme=${theme}, label: left padding goes from one that was deleted to the part's own`;
  expect(await said(kit)).toEqual([goes("Light"), yours[1], goes("Dark")]);
  expect(await drawn(kit)).toEqual([yours[1]]);
  expect([at(COPY), other].map((n) => [n.paddingLeft, n.boundVariables.paddingLeft.id])).toEqual(Array(2).fill([8, (await variable("Size and type/space/2")).id]));
  // With a colour of theirs beside it, it is.
  at(COPY).fills = [...at(COPY).fills, OWN];
  pink.remove();
  expect(await drawn(kit)).toEqual([`${ours("Light", "fill")} one that was deleted and #ff0080`]);
});

test("words whose text style someone deleted are given the one that is made again, also when a Draw was stopped before it came to them", async () => {
  for (let after = 1; after < 12; after++) {
    file = standIn({ fonts: ["Inter Regular", "Inter Bold"] });
    (globalThis as Any).figma = file.figma;
    await drawn(kit);
    (await style()).remove();
    expect(label().children[0].textStyleId).toBe("");
    file.stopAfter(after);
    await draw(kit).catch(() => {});
    file.stopAfter(Infinity);
    expect((await said(kit)).filter((s) => /^(yours|by hand)/.test(s)), `stopped after ${after}`).toEqual([]);
    expect(await drawn(kit)).toEqual([]);
    expect(label().children[0].textStyleId).toBe((await style()).id);
  }
  // Taken off after that, it is theirs to do without.
  label().children[0].fontSize = 20;
  expect(await drawn(kit)).toEqual(["yours: Label, Theme=Light, words: text style was changed by hand from Body to none of the kit's"]);
});

test("words someone had set another way before they deleted their text style stay so, and the others are in the one that is made again", async () => {
  await drawn(kit);
  label().children[0].fontSize = 20;
  (await style()).remove();
  const yours = ["yours: Label, Theme=Light, words: text style was changed by hand from Body to none of the kit's"];
  expect((await said(kit)).filter((s) => !s.startsWith("make"))).toEqual(yours);
  // The code has another size by now too.
  expect(await drawn(withIn([words], (k) => void (k.textStyles[0].fields.fontSize = plain(16))))).toEqual(yours);
  expect(["Light", "Dark"].map((t) => at(`label/Theme=${t}`).children[0]).map((n) => [n.fontSize, Boolean(n.textStyleId)])).toEqual([[20, false], [16, true]]);
});

test("an underline someone gave words that the code has made a property of since goes, and is said before", async () => {
  const own = withIn([{ ...words, prop: undefined, words: "New" }], (k) => {
    k.components[0].props = [];
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
  });
  await drawn(own);
  at(`${LABEL}/words`).textDecoration = "UNDERLINE";
  expect(await said(own)).toEqual(["yours: Label, Theme=Light, words: decoration was changed by hand from none to underline"]);
  // Figma keeps one underline for all the words of a property, so one look's alone can't stay.
  expect(await said(kit)).toContain("by hand: Label, Theme=Light, words: decoration was changed by hand from none to underline");
  expect(await drawn(kit)).toEqual([]);
  expect(["Light", "Dark"].map((t) => at(`label/Theme=${t}/words`).textDecoration)).toEqual(["NONE", "NONE"]);
});

test("words someone put in capitals stay so, out of their style as Figma has it, until the code's style has them too", async () => {
  await drawn(kit);
  label().children[0].textCase = "UPPER";
  const yours = "yours: Label, Theme=Light, words: text style was changed by hand from Body to none of the kit's";
  expect(await said(kit)).toEqual([yours]);
  const cased = (textCase: string) => withIn([words], (k) => void (k.textStyles[0].fields.textCase = plain(textCase) as Any));
  expect(await drawn(cased("LOWER"))).toEqual([yours]);
  expect(["Light", "Dark"].map((t) => at(`label/Theme=${t}/words`).textCase)).toEqual(["UPPER", "LOWER"]);
  expect(await drawn(cased("UPPER"), true)).toEqual([]);
  expect(["Light", "Dark"].map((t) => at(`label/Theme=${t}/words`).textCase)).toEqual(["UPPER", "UPPER"]);
  expect(await drawn(kit)).toEqual([]);
  expect(label().children[0].textCase).toBe("ORIGINAL");
});

test("words someone put in capitals stay so when the code gives them another style", async () => {
  await drawn(kit);
  label().children[0].textCase = "UPPER";
  const small = withIn([{ ...words, style: "style/Small" }], (k) => void k.textStyles.push({ ...structuredClone(k.textStyles[0]), key: "style/Small", name: "Small" }));
  expect(await drawn(small)).toEqual(["yours: Label, Theme=Light, words: text style was changed by hand from Body to none of the kit's, and in the code to Small"]);
  expect(["Light", "Dark"].map((t) => at(`label/Theme=${t}/words`).textCase)).toEqual(["UPPER", "ORIGINAL"]);
  // Asked for, the code's style comes back whole.
  expect(await drawn(small, true)).toEqual([]);
  expect([label().children[0].textCase, label().children[0].textStyleId]).toEqual(["ORIGINAL", at("label/Theme=Dark/words").textStyleId]);
});

test.each<[string, Layer]>([
  ["a box", { ...box("dot"), fields: { height: plain(8), layoutSizingHorizontal: plain("FILL") } }],
  ["a text", { ...words, name: "dot", prop: undefined, words: "Off", fields: { layoutSizingHorizontal: plain("FILL") } }],
])("%s that fills its row and that someone hides is hidden, and nothing else", async (_, dot) => {
  const next = (height: number, gap: number) => withIn([words, dot], (k) => k.components[0].variants.forEach(({ tree }) => Object.assign(tree.fields, { width: plain(90), height: plain(height), itemSpacing: plain(gap) })));
  await drawn(next(30, 3));
  const it = at(`${LABEL}/dot`);
  const { width, textAutoResize } = it;
  it.visible = false;
  const yours = ["yours: Label, Theme=Light, dot: visibility was changed by hand from shown to hidden"];
  expect(await said(next(30, 3))).toEqual(yours);
  expect(await drawn(next(40, 5))).toEqual(yours);
  it.visible = true;
  expect([it.layoutSizingHorizontal, it.width, it.textAutoResize]).toEqual(["FILL", width - 2, textAutoResize]);
  expect(await said(next(40, 5))).toEqual([]);
});

test("a copy that fills its row and that someone hides is hidden, and nothing else, also as the code lets it be as wide as its part", async () => {
  const card = (fill: boolean) => withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => {
    tree.fields.width = plain(300);
    if (fill) tree.layers![0].fields.layoutSizingHorizontal = plain("FILL");
  }));
  await drawn(card(true));
  const copy = at("card/Theme=Light/label");
  copy.visible = false;
  const yours = ["yours: Card, Theme=Light, label: visibility was changed by hand from shown to hidden"];
  for (const fill of [true, false, true]) {
    expect(await drawn(card(fill))).toEqual(yours);
    copy.visible = true;
    // Beside it is a slot of 100.
    expect([copy.layoutSizingHorizontal, copy.width]).toEqual(fill ? ["FILL", 300 - 100] : ["HUG", label().width]);
    copy.visible = false;
  }
});

test("a copy whose look someone deleted follows its part again: nobody changed the copy", async () => {
  await drawn(kit);
  label().remove();
  await drawn(kit);
  expect((await at("card/Theme=Light/label").getMainComponentAsync()).id).toBe(label().id);
  expect(await said(kit)).toEqual([]);
});

// Two values that Figma, or the plugin, writes in one go: the one next to it is changed in the code, and theirs stays.
const inFont = (family: string, weight: number) => withIn([words], (k) => void Object.assign(k.textStyles[0].fields, { fontFamily: plain(family), fontWeight: plain(weight) }));
test("their weight stays when the code changes the font, and their font when it changes the weight", async () => {
  await drawn(inFont("Inter", 400));
  const body = await style();
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  body.fontName = { family: "Inter", style: "Bold" };
  expect(await drawn(inFont("Poppins", 400))).toEqual(["yours: The text style Body: font weight was changed by hand from 400 to 700"]);
  expect(body.fontName).toMatchObject({ family: "Poppins", style: "Bold" });
  await drawn(inFont("Poppins", 400), true);
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  body.fontName = { family: "Inter", style: "Regular" };
  expect(await drawn(inFont("Poppins", 700))).toEqual(["yours: The text style Body: font family was changed by hand from Poppins to Inter"]);
  expect(body.fontName).toMatchObject({ family: "Inter", style: "Bold" });
});

test("a font's token someone gave another font keeps it, in the weight the code has by now", async () => {
  const tied = (weight: number) => withIn([words], (k) => {
    k.variables.push({ key: "Size and type/font", collection: "Size and type", name: "font", type: "STRING", value: "Inter", css: "--font", code: "Inter", from: "--font", about: "", scopes: ["FONT_FAMILY"] });
    Object.assign(k.textStyles[0].fields, { fontFamily: { value: "Inter", tie: "Size and type/font" }, fontWeight: plain(weight) });
  });
  await drawn(tied(400));
  await figma.loadFontAsync({ family: "Poppins", style: "Regular" });
  put(await variable("Size and type/font"), "Poppins");
  expect(await drawn(tied(700))).toEqual(["yours: font in Size and type was changed by hand from Inter to Poppins"]);
  expect((await style()).fontName).toMatchObject({ family: "Poppins", style: "Bold" });
});

test("a ring someone made wider keeps that when the code changes how tall it is, and the other way round", async () => {
  await drawn(withIn([words, ring(plain(1), 2)]));
  const it = at(`${LABEL}/ring`);
  const up = it.parent;
  it.resize(up.width + 2 * 11, it.height);
  it.x = -11;
  expect(await drawn(withIn([words, ring(plain(1), 2, 5)]))).toEqual(["yours: Label, Theme=Light, ring: distance left and right was changed by hand from 2 to 10"]);
  expect([it.x, it.width - up.width, it.y, it.height - up.height]).toEqual([-11, 22, -6, 12]);
});

test("a side someone moved stays when the code moves the other, and the size follows", async () => {
  const kept = (left: number, right: number) => withIn([{ ...box("line"), place: "own", fields: { left: plain(left), right: plain(right), top: plain(0), height: plain(2) } }], (k) => k.components[0].variants.forEach((v) => (v.tree.fields.width = plain(100))));
  await drawn(kept(4, 4));
  const line = at(`${LABEL}/line`);
  line.resize(86, 2);
  line.x = 10;
  expect(await drawn(kept(4, 20))).toEqual(["yours: Label, Theme=Light, line: distance from the left was changed by hand from 4 to 10"]);
  expect([line.x, line.width]).toEqual([10, 70]);
  await drawn(kept(4, 20), true);
  line.resize(66, 2);
  expect(await drawn(kept(12, 20))).toEqual(["yours: Label, Theme=Light, line: distance from the right was changed by hand from 20 to 30"]);
  expect([line.x, line.width]).toEqual([12, 58]);
});

test("an underline someone gave a look's own words stays when the code gives them another style", async () => {
  const styled = (style: string) => withIn([{ ...words, prop: undefined, words: "Off", style }], (k) => {
    k.textStyles.push({ ...structuredClone(k.textStyles[0]), key: "style/Small", name: "Small", fields: { ...k.textStyles[0].fields, fontSize: plain(12) } });
    k.components[0].props = [];
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
  });
  await drawn(styled("style/Body"));
  const own = at(`${LABEL}/words`);
  own.textDecoration = "UNDERLINE";
  const before = await said(styled("style/Body"));
  expect(before.every((s) => s.startsWith("yours: Label, Theme=Light, words: ")), before.join()).toBe(true);
  await drawn(styled("style/Small"));
  expect(own.textDecoration).toBe("UNDERLINE");
});

test.each<[string, (n: Any) => void, string]>([
  ["took off", (n) => void (n.textDecoration = "NONE"), "none"],
  ["made a line through the words", (n) => void (n.textDecoration = "STRIKETHROUGH"), "strikethrough"],
])("an underline that someone %s stays so when the code moves its own, in a text style and in words of a look's own", async (_, change, now) => {
  const lined = (distance?: number) => {
    const line = { textDecoration: { value: "UNDERLINE", plain: "its CSS" }, ...(distance ? { textDecorationOffset: plain(distance), textDecorationThickness: plain(2) } : {}) };
    return withIn([{ ...words, prop: undefined, words: "Off", fields: line }], (k) => {
      k.textStyles.push({ ...structuredClone(k.textStyles[0]), key: "style/Link", name: "Link", fields: { ...k.textStyles[0].fields, ...line } });
      k.components[0].props = [];
      for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
    });
  };
  await drawn(lined());
  const link = (await figma.getLocalTextStylesAsync()).find((s) => keyOf(s) === "style/Link") as Any;
  const [own, other] = ["Light", "Dark"].map((t) => at(`label/Theme=${t}/words`));
  for (const n of [own, link]) change(n);
  const yours = ["The text style Link", "Label, Theme=Light, words"].map((it) => `yours: ${it}: decoration was changed by hand from underline to ${now}`);
  expect((await said(lined())).filter((s) => s.startsWith("yours"))).toEqual(yours);
  expect((await drawn(lined(4))).filter((s) => !s.startsWith("make"))).toEqual(yours);
  expect([own, link, other].map((n) => n.textDecoration)).toEqual([own.textDecoration, own.textDecoration, "UNDERLINE"]);
  expect(other.textDecorationOffset).toEqual({ unit: "PIXELS", value: 4 });
  // Put back, it is the code's again, where that has it by now.
  expect((await drawn(lined(4), true)).filter((s) => !s.startsWith("make"))).toEqual([]);
  expect([own, link].map((n) => [n.textDecoration, n.textDecorationOffset, n.textDecorationThickness])).toEqual(Array(2).fill(["UNDERLINE", { unit: "PIXELS", value: 4 }, { unit: "PIXELS", value: 2 }]));
});

const HEART = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M0 0H16V16Z"/><path d="M4 4H8V8Z"/></svg>';
const icon = (path: string, fill: typeof red): Layer => ({ name: "icon", kind: "shape", path, fields: { width: plain(16), height: plain(16) }, fills: [fill] });
test("a piece of a drawing someone painted keeps its colour, until the code has another drawing, which is said", async () => {
  await drawn(withIn([words, icon(HEART, red)]));
  const pieces = () => at(`${LABEL}/icon`).findAll((n: Any) => n.type === "VECTOR");
  const green = { type: "SOLID", color: { r: 0, g: 1, b: 0 } };
  pieces()[1].fills = [green];
  const yours = "Label, Theme=Light, icon: fill was changed by hand from #ff0000 to #00ff00";
  expect(await drawn(withIn([words, icon(HEART, blue)]))).toEqual([`yours: ${yours}, and in the code to #0000ff`]);
  expect(pieces().map((v: Any) => v.fills[0].color)).toEqual([{ r: 0, g: 0, b: 1 }, green.color]);
  const other = withIn([words, icon(HEART.replace("8V8", "8V9"), blue)]);
  expect(await said(other)).toEqual(expect.arrayContaining([`by hand: ${yours}`]));
  expect(await drawn(other)).toEqual([]);
});

test("what someone painted a line of a drawing with, or hid of it, stays, and so does the drawing as the code gets another", async () => {
  const LINES = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M0 0H16V16Z"/><path d="M4 4H8V8Z"/></svg>';
  const lined = (path: string): Layer => ({ name: "icon", kind: "shape", path, fields: { width: plain(16), height: plain(16), strokeWeight: plain(1) }, strokes: [red] });
  await drawn(withIn([words, lined(LINES)]));
  const pieces = (theme: string) => at(`label/Theme=${theme}/icon`).findAll((n: Any) => n.type === "VECTOR");
  pieces("Light")[1].fills = [{ type: "SOLID", color: { r: 0, g: 1, b: 0 } }];
  pieces("Dark")[0].visible = false;
  const yours = ["yours: Label, Theme=Light, icon: fill was changed by hand from nothing to #00ff00", "yours: Label, Theme=Dark, icon: drawing was changed by hand"];
  expect([await said(withIn([words, lined(LINES)])), await drawn(withIn([words, lined(LINES)]))]).toEqual([yours, yours]);
  expect([pieces("Light")[1].fills.length, pieces("Dark")[0].visible]).toEqual([1, false]);
  // One that came with a line has the code's, also where they took it away.
  await drawn(withIn([words, lined(LINES)]), true);
  pieces("Light")[0].strokes = [];
  expect(await drawn(withIn([words, { ...lined(LINES), strokes: [blue] }]))).toEqual(["yours: Label, Theme=Light, icon: line was changed by hand from #ff0000 to nothing, and in the code to #0000ff"]);
  expect(pieces("Light").map((v: Any) => v.strokes.length)).toEqual([0, 1]);
  await drawn(withIn([words, lined(LINES)]), true);
  pieces("Dark")[0].visible = false;
  // The one with a hidden piece is theirs, whatever the code draws and paints there by now.
  const other = withIn([words, icon(LINES.replace("8V8", "8V9"), blue)]);
  expect(await drawn(other)).toEqual(["yours: Label, Theme=Dark, icon: drawing was changed by hand, and in the code too"]);
  expect(pieces("Dark").map((v: Any) => [v.visible, v.strokes.length, v.fills.length])).toEqual([[false, 1, 0], [true, 1, 0]]);
  expect(await drawn(other, true)).toEqual([]);
});

test.each<[string, Partial<Layer>, string[]]>([
  ["a box", {}, []],
  ["a box with a line outside it", { strokes: [red], fields: { strokeWeight: plain(5), strokeAlign: plain("OUTSIDE") } }, []],
  ["a box whose line they hide", { strokes: [red], fields: { strokeWeight: plain(3) } }, ["yours: Label, Theme=Light, rule: line was changed by hand from #ff0000 to nothing"]],
])("padding someone gives %s, which has no room for it, makes that larger, and is all they changed", async (_, line, hidden) => {
  const low = (height?: number) => withIn([words, { ...box("rule"), ...line, fields: { layoutMode: plain("HORIZONTAL"), width: plain(40), ...(height && { height: plain(height) }), ...line.fields } }]);
  await drawn(low(8));
  const it = at(`${LABEL}/rule`);
  if (hidden.length) it.strokes = it.strokes.map((s: Any) => ({ ...s, visible: false }));
  it.paddingTop = 20;
  const yours = ["yours: Label, Theme=Light, rule: top padding was changed by hand from 0 to 20", ...hidden];
  expect([it.height, await said(low(8))]).toEqual([20, yours]);
  expect(await drawn(low(9))).toEqual(yours);
  expect([await drawn(low(30)), it.height]).toEqual([yours, 30]);
  expect([await drawn(low(9)), await drawn(low()), it.layoutSizingVertical]).toEqual([yours, yours, "HUG"]);
  expect([await drawn(low(9), true), it.height]).toEqual([[], 9]);
});

test("a box is as small as the token of its size that someone made smaller, once less padding leaves the room", async () => {
  const icon = withIn([words, { ...box("icon"), fields: { layoutMode: plain("HORIZONTAL"), width: plain(40), height: { value: 8, tie: "Size and type/space/2" }, paddingTop: plain(6) } }]);
  await drawn(icon);
  const it = at(`${LABEL}/icon`);
  put(await variable("Size and type/space/2"), 3);
  it.paddingTop = 1;
  // Figma keeps it as large as the padding held it. Nobody gave it that size.
  expect([it.height, Boolean(it.boundVariables.height)]).toEqual([6, true]);
  const theirs = ["yours: space/2 in Size and type was changed by hand from 8 to 3", "yours: Label, Theme=Light, icon: top padding was changed by hand from 6 to 1"];
  const rest = (await said(icon)).filter((s) => !theirs.includes(s));
  expect(rest).toEqual(["change: Label, Theme=Light, icon: height goes from 6 to space/2"]);
  expect([await drawn(icon), it.height, Boolean(it.boundVariables.height)]).toEqual([theirs, 3, true]);
});

const COPY = "card/Theme=Light/label";
/** A Label as high as it is told, with nothing round its words. */
const low = (height: number) => boxed({ height: plain(height), paddingTop: plain(0), paddingBottom: plain(0) });

test.each<[string, (n: Any) => void, string]>([
  ["padding", (n) => void (n.paddingTop = 38), "top padding was changed by hand from the part's own to 38"],
  ["a least height", (n) => void (n.minHeight = 40), "min height was changed by hand from the part's own to 40"],
  ["a thick line", (n) => void (n.strokeWeight = 20), "line's width was changed by hand from the part's own to 20"],
])("%s someone gives a copy, which has no room for it, makes that larger, and is all they changed", async (_, give, says) => {
  const lined = (height: number) => {
    const k = low(height);
    for (const { tree } of k.components[0].variants) Object.assign(tree, { strokes: [red] }).fields.strokeWeight = plain(1);
    return k;
  };
  await drawn(lined(20));
  const copy = at(COPY);
  give(copy);
  const yours = [`yours: Card, Theme=Light, label: ${says}`];
  expect([copy.height, await said(lined(20))]).toEqual([40, yours]);
  expect([await drawn(lined(25)), copy.height]).toEqual([yours, 40]);
  // Where there is room for it, it is as high as its part, though Figma would leave it as it was.
  expect([await drawn(lined(50)), copy.height]).toEqual([yours, 50]);
  expect([await drawn(lined(20)), copy.height]).toEqual([yours, 40]);
  expect([await drawn(lined(20), true), copy.height]).toEqual([[], 20]);
  expect([await drawn(lined(30)), copy.height]).toEqual([[], 30]);
});

/** What Figma says of a copy in which someone changed a layer. */
const within = (n: Any) => ({ id: `I${n.id};3:4`, overriddenFields: ["fills"] });
test.each([["", false], [", also where something in the copy stays", true]])("a copy that padding made larger than the token of its part's size has that size again once the padding goes back%s", async (_, stays) => {
  const tied = boxed({ height: { value: 8, tie: "Size and type/space/2" }, paddingTop: plain(0), paddingBottom: plain(0) });
  await drawn(tied);
  const copy = at(COPY);
  copy.paddingTop = 40;
  if (stays) copy._besides = [within(copy)];
  expect([copy.height, Boolean(copy.boundVariables.height)]).toEqual([40, true]);
  expect(await drawn(tied)).toEqual(["yours: Card, Theme=Light, label: top padding was changed by hand from the part's own to 40"]);
  expect([await drawn(tied, true), copy.height, Boolean(copy.boundVariables.height)]).toEqual([[], 8, true]);
});

test("a height someone gives a copy stays theirs, also where they give it padding too", async () => {
  await drawn(low(20));
  const copy = at(COPY);
  copy.resize(copy.width, 60);
  copy.paddingTop = 40;
  const yours = ["top padding was changed by hand from the part's own to 40", "vertical resizing was changed by hand from the part's own to fixed"].map((s) => `yours: Card, Theme=Light, label: ${s}`);
  expect([copy.height, await said(low(20))]).toEqual([60, yours]);
  expect([await drawn(low(25)), copy.height]).toEqual([yours, 60]);
  expect([await drawn(low(25), true), copy.height]).toEqual([[], 25]);
});

const OWN = { type: "SOLID", color: { r: 1, g: 0, b: 0.5 } };
const CLIP = "a clip";
/** What someone can give a copy, the space they have a token of among it, and how each is said. */
const TO_A_COPY: [string, (n: Any, t: Any) => void, string[]][] = [
  ["a colour", (n) => void (n.fills = [OWN]), ["fill was changed by hand from the part's own to #ff0080"]],
  ["a line", (n) => void Object.assign(n, { strokes: [OWN], strokeWeight: 3 }), ["line was changed by hand from the part's own to #ff0080", "line's width was changed by hand from the part's own to 3"]],
  ["a blur", (n) => void (n.effects = [{ type: "LAYER_BLUR", blurType: "NORMAL", radius: 4, visible: true }]), ["shadow was changed by hand from the part's own to a layer blur"]],
  ["corners", (n) => void (n.cornerRadius = 21), ["corners were changed by hand from the part's own to 21"]],
  ["one corner", (n) => void (n.topLeftRadius = 21), ["top left radius was changed by hand from the part's own to 21"]],
  ["opacity", (n) => void (n.opacity = 0.5), ["opacity was changed by hand from the part's own to 0.5"]],
  ["another gap, by a token", (n, t) => n.setBoundVariable("itemSpacing", t), ["gap was changed by hand from the part's own to space/2"]],
  ["the same gap, by a token", (n, t) => n.setBoundVariable("itemSpacing", t), ["gap was changed by hand from the part's own to space/2"]],
  ["another padding, not by the part's token", (n) => void (n.paddingLeft = 3), ["left padding was changed by hand from the part's own to 3"]],
  ["another alignment", (n) => void (n.primaryAxisAlignItems = "MAX"), ["alignment along its direction was changed by hand from the part's own to end"]],
  ["a line outside", (n) => void (n.strokeAlign = "OUTSIDE"), ["line's side was changed by hand from the part's own to outside"]],
  [CLIP, (n) => void (n.clipsContent = true), ["clip content was changed by hand from the part's own to on"]],
];
test.each(TO_A_COPY)("%s someone gives a copy stays, is said each time, and is its part's own once the code's values are put back", async (_, give, says) => {
  await drawn(kit);
  const copies = [COPY, "example/label"];
  for (const key of copies) give(at(key), await variable("Size and type/space/2"));
  const yours = ["Card, Theme=Light, label", "The example A label, light"].flatMap((it) => says.map((s) => `yours: ${it}: ${s}`));
  expect(await said(kit)).toEqual(yours);
  // It stays as its part gets other values. Put back it is as its part, whatever that gets from then on.
  const next = boxed({ itemSpacing: plain(8) });
  const last = boxed({ itemSpacing: plain(5), paddingLeft: plain(9), cornerRadius: plain(2), opacity: plain(0.8), strokeWeight: plain(2), primaryAxisAlignItems: plain("CENTER") }, (k) => {
    for (const { tree } of k.components[0].variants) Object.assign(tree, { fills: [blue], strokes: [blue], shadows: [{ colour: red, x: plain(0), y: plain(1), blur: plain(2), spread: plain(0) }] });
  });
  expect(await drawn(next)).toEqual(yours);
  for (const [k, back] of [[next, true], [last, false]] as const) {
    expect(await drawn(k, back)).toEqual([]);
    expect(copies.map((key) => boxOf(at(key)))).toEqual([boxOf(label()), boxOf(label())]);
  }
});

/** All that someone can give a copy, by its field, and what each is tied to. */
const boxOf = (n: Any, ...more: string[]) => Object.fromEntries(["fills", "strokes", "strokeAlign", "strokeTopWeight", "strokeLeftWeight", "effects", "topLeftRadius", "topRightRadius", "opacity", "itemSpacing", "paddingLeft", "primaryAxisAlignItems", "clipsContent", ...more].map((f) => [f, JSON.stringify([n[f], n.boundVariables[f]?.id])]));
const wholeOf = (n: Any) => boxOf(n, "minHeight", "width", "height");
/** The small kit whose Label has a second state that is another all round, and whose Card shows the one it is told. */
const showing = (State: string) => {
  const k = inStates(boxed({ width: plain(80), height: plain(30), strokeWeight: plain(1) }));
  for (const { look, tree } of k.components[0].variants) {
    if (look.State === "Rest") continue;
    Object.assign(tree.fields, { width: plain(100), height: plain(44), strokeWeight: plain(2), itemSpacing: plain(5), paddingLeft: plain(9), cornerRadius: plain(2), opacity: plain(0.8), primaryAxisAlignItems: plain("CENTER"), overflow: plain("HIDDEN"), minHeight: plain(6) });
    Object.assign(tree, { fills: [blue], strokes: [blue], shadows: [{ colour: red, x: plain(0), y: plain(1), blur: plain(2), spread: plain(0) }] });
  }
  for (const { tree } of k.components[1].variants) tree.layers![0].look!.State = State;
  return k;
};
test.each([
  ...TO_A_COPY.filter(([what]) => what !== CLIP),
  ["a least height", (n) => void (n.minHeight = 20), ["min height was changed by hand from the part's own to 20"]],
  ["a size", (n) => n.resize(90, 60), ["horizontal", "vertical"].map((way) => `${way} resizing was changed by hand from the part's own to fixed`)],
  ["a height by a token", (n, t) => n.setBoundVariable("height", t), ["vertical resizing was changed by hand from the part's own to fixed"]],
] as typeof TO_A_COPY)("%s someone gives a copy stays when the code gives it another look, and the first one again", async (_, give, says) => {
  await drawn(showing("Rest"));
  const before = wholeOf(at(COPY));
  give(at(COPY), await variable("Size and type/space/2"));
  const given = Object.fromEntries(Object.entries(wholeOf(at(COPY))).filter(([f, v]) => v !== before[f]));
  const yours = says.map((s) => `yours: Card, Theme=Light, label: ${s}`);
  expect(await said(showing("Rest"))).toEqual(yours);
  for (const State of ["Hover", "Rest", "Hover"]) {
    expect(await drawn(showing(State))).toEqual(yours);
    expect(wholeOf(at(COPY))).toEqual({ ...wholeOf(at(`label/Theme=Light, State=${State}`)), ...given });
  }
  // Put back it is as its part, in this look and in the one it was given it in.
  for (const State of ["Hover", "Rest"]) {
    expect(await drawn(showing(State), State === "Hover")).toEqual([]);
    expect(wholeOf(at(COPY))).toEqual(wholeOf(at(`label/Theme=Light, State=${State}`)));
  }
});
test("a height someone gave a copy that only their own padding leaves room for stays as it gets another look", async () => {
  const roomy = (State: string) => {
    const k = showing(State);
    for (const { look, tree } of k.components[0].variants) Object.assign(tree.fields, { paddingTop: plain(look.State === "Rest" ? 10 : 18), paddingBottom: plain(10) });
    return k;
  };
  await drawn(roomy("Rest"));
  const copy = Object.assign(at(COPY), { paddingTop: 1, paddingBottom: 1 });
  copy.resize(80, 12);
  const yours = await said(roomy("Rest"));
  expect([await drawn(roomy("Hover")), copy.paddingTop, copy.paddingBottom, copy.height]).toEqual([yours, 1, 1, 12]);
});
test("a copy someone made as wide as its words stays so as it gets another look", async () => {
  await drawn(showing("Rest"));
  at(COPY).layoutSizingHorizontal = "HUG";
  expect(await drawn(showing("Hover"))).toEqual(["yours: Card, Theme=Light, label: horizontal resizing was changed by hand from the part's own to hug contents"]);
  expect([at(COPY).layoutSizingHorizontal, at(COPY).layoutSizingVertical, at(COPY).height]).toEqual(["HUG", "FIXED", 44]);
});
test("a copy that gets another look is given only what Figma took from it", async () => {
  // Written again a colour would lose the colour style that someone has it from.
  const alike = (State: string) => {
    const k = showing(State);
    for (const { tree } of k.components[0].variants) tree.fills = [blue];
    return k;
  };
  await drawn(alike("Rest"));
  const copy = Object.assign(at(COPY), { fills: [OWN], opacity: 0.5 });
  const written = vi.spyOn(Object.getPrototypeOf(copy), "fills", "set");
  await drawn(alike("Hover"));
  expect([written.mock.contexts.includes(copy), copy.fills[0].color.b, copy.opacity]).toEqual([false, 0.5, 0.5]);
  written.mockRestore();
});
test("a baseline someone set a copy's words on is nothing a look that is a column can have, and the rest stays", async () => {
  const column = (State: string) => {
    const k = showing(State);
    for (const { look, tree } of k.components[0].variants) Object.assign(tree.fields, { layoutMode: plain(look.State === "Rest" ? "HORIZONTAL" : "VERTICAL"), counterAxisAlignItems: plain(look.State === "Rest" ? "MIN" : "CENTER") });
    return k;
  };
  await drawn(column("Rest"));
  Object.assign(at(COPY), { counterAxisAlignItems: "BASELINE", itemSpacing: 40 });
  expect(await drawn(column("Hover"))).toEqual(["yours: Card, Theme=Light, label: gap was changed by hand from the part's own to 40"]);
  expect([at(COPY).counterAxisAlignItems, at(COPY).itemSpacing]).toEqual(["CENTER", 40]);
});
test("a Draw that is stopped as it gives a copy another look loses nothing of what someone gave that", async () => {
  let stops = 0;
  for (let n = 0, stopped = true; stopped; n++) {
    file = standIn();
    (globalThis as Any).figma = file.figma;
    await draw(showing("Rest"));
    Object.assign(at(COPY), { fills: [OWN], opacity: 0.5 }).setBoundVariable("itemSpacing", await variable("Size and type/space/2"));
    at(COPY).resize(90, 60);
    const yours = (await said(showing("Rest"))).sort();
    file.again();
    file.stopAfter(n);
    stopped = await draw(showing("Hover")).then(() => false, () => true);
    file.stopAfter(Infinity);
    stops += Number(stopped);
    expect((await drawn(showing("Hover"))).sort(), String(n)).toEqual(yours);
  }
  expect([stops > 10, at(COPY).opacity, at(COPY).boundVariables.itemSpacing !== undefined, at(COPY).width, at(COPY).height]).toEqual([true, 0.5, true, 90, 60]);
});
/** Numbers someone can give a copy: by the kit's field, what the code has there at first, what they give, and how that is said. */
const NUMBERS: [string, number, number, (n: Any) => void, string][] = [
  ["opacity", 0.9, 0.33, (n) => void (n.opacity = 0.33), "opacity was"], ["paddingLeft", 9, 30, (n) => void (n.paddingLeft = 30), "left padding was"], ["itemSpacing", 3, 30, (n) => void (n.itemSpacing = 30), "gap was"],
  ["topLeftRadius", 2, 17, (n) => void (n.topLeftRadius = 17), "top left radius was"], ["cornerRadius", 2, 17, (n) => void (n.cornerRadius = 17), "corners were"],
  ["strokeTopWeight", 1, 7, (n) => void (n.strokeTopWeight = 7), "stroke top weight was"], ["strokeWeight", 1, 7, (n) => void (n.strokeWeight = 7), "line's width was"],
  ["minWidth", 10, 44, (n) => void (n.minWidth = 44), "min width was"], ["maxWidth", 400, 200, (n) => void (n.maxWidth = 200), "max width was"], ["minHeight", 10, 44, (n) => void (n.minHeight = 44), "min height was"], ["maxHeight", 400, 200, (n) => void (n.maxHeight = 200), "max height was"],
  ["width", 80, 90, (n) => n.resize(90, n.height), "horizontal resizing was"], ["height", 30, 60, (n) => n.resize(n.width, 60), "vertical resizing was"],
];
/** The small kit whose Label has this in one field, and with two more tokens: one that makes things small, or lets much through, and one a little larger. */
const having = (field: string, value: Layer["fields"][string], change: (k: Kit) => void = () => {}) => boxed({ width: plain(80), height: plain(30), strokeWeight: plain(1), [field]: value }, (k) => {
  const [of] = k.variables.filter((v) => v.name === "space/2");
  for (const [name, value] of [["few", 12], ["more", 60]] as const) k.variables.push({ ...of, key: `Size and type/${name}`, name, value, code: String(value), css: `--${name}`, from: `--${name}`, scopes: field === "opacity" ? ["OPACITY"] : ["GAP"] });
  for (const { tree } of k.components[0].variants) tree.strokes = [red];
  change(k);
});
const byToken = (field: string, name: "few" | "more") => ({ value: { few: 12, more: 60 }[name] / (field === "opacity" ? 100 : 1), tie: `Size and type/${name}` });
/** What a layer has in a field, with what it is tied to. */
const inField = (n: Any, field: string) => ({ cornerRadius: ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"], strokeWeight: ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] }[field] ?? [field]).map((f) => [Math.round(n[f] * 100) / 100, n.boundVariables[f]?.id]);

test.each(NUMBERS)("%s: %s in the code, %s someone gave a copy stays when the code has a token there, another, and a number again", async (field, its, own, give, says) => {
  await drawn(having(field, plain(its)));
  const copies = [COPY, "example/label"];
  for (const key of copies) give(at(key));
  // How large a copy in an example is stays too, but isn't said: those are there to be tried out.
  const size = /^(width|height)$/.test(field);
  const yours = ["Card, Theme=Light, label", ...(size ? [] : ["The example A label, light"])].map((it) => `yours: ${it}: ${says} changed by hand from the part's own to ${size ? "fixed" : own}`);
  expect(await said(having(field, plain(its)))).toEqual(yours);
  const theirs = Array(inField(label(), field).length).fill([own, undefined]);
  for (const next of [byToken(field, "few"), byToken(field, "more"), plain(its)]) {
    expect(await drawn(having(field, next))).toEqual(yours);
    expect([...copies.map((key) => inField(at(key), field)), inField(label(), field)[0][0]]).toEqual([theirs, theirs, next.value]);
  }
  // Put back it has its part's, and whatever that gets from then on.
  if (size) copies.pop();
  for (const [next, back] of [[byToken(field, "few"), true], [byToken(field, "more"), false], [plain(its), false]] as const) {
    expect(await drawn(having(field, next), back)).toEqual([]);
    expect(copies.map((key) => inField(at(key), field))).toEqual(copies.map(() => inField(label(), field)));
  }
});
test.each(NUMBERS)("%s: %s in the code, %s someone gave a copy stays when the look it gets has a token there", async (field, its, own, give) => {
  const looks = (State: string, next: Layer["fields"][string]) => {
    const k = inStates(having(field, plain(its)));
    for (const { look, tree } of k.components[0].variants) if (look.State === "Hover") tree.fields[field] = next;
    for (const { tree } of k.components[1].variants) tree.layers![0].look!.State = State;
    return k;
  };
  const few = byToken(field, "few");
  await drawn(looks("Rest", few));
  give(at(COPY));
  const yours = await said(looks("Rest", few));
  const theirs = inField(at(COPY), field);
  for (const [State, next] of [["Hover", few], ["Rest", few], ["Hover", plain(its)], ["Rest", byToken(field, "more")], ["Hover", byToken(field, "more")]] as const) {
    expect(await drawn(looks(State, next)), State).toEqual(yours);
    expect(inField(at(COPY), field), State).toEqual(theirs);
  }
  expect(theirs[0]).toEqual([own, undefined]);
});
test("a line someone tied to a token on all sides of a copy is as wide as that when the code's goes from a token to a number", async () => {
  await drawn(having("strokeWeight", byToken("strokeWeight", "few")));
  const eight = await variable("Size and type/space/2");
  at(COPY).setBoundVariable("strokeWeight", eight);
  const yours = ["yours: Card, Theme=Light, label: line's width was changed by hand from the part's own to space/2"];
  for (const next of [byToken("strokeWeight", "few"), plain(2), byToken("strokeWeight", "more"), plain(3)]) {
    expect(await drawn(having("strokeWeight", next))).toEqual(yours);
    expect(inField(at(COPY), "strokeWeight")).toEqual(Array(4).fill([8, eight.id]));
  }
});
test("a number someone gave a copy is over once the code has a token that comes to it", async () => {
  await drawn(having("itemSpacing", plain(3)));
  at(COPY).itemSpacing = 12;
  expect(await drawn(having("itemSpacing", byToken("itemSpacing", "few")))).toEqual([]);
  for (const next of [byToken("itemSpacing", "more"), plain(5)]) {
    expect(await drawn(having("itemSpacing", next))).toEqual([]);
    expect(inField(at(COPY), "itemSpacing")).toEqual(inField(label(), "itemSpacing"));
  }
});
test("a Draw that is stopped as the code gets a token loses no number that someone gave a copy", async () => {
  let stops = 0;
  const [before, after] = [plain(3), byToken("itemSpacing", "few")].map((v) => having("itemSpacing", v));
  for (let n = 0, stopped = true; stopped; n++) {
    file = standIn();
    (globalThis as Any).figma = file.figma;
    await draw(before);
    at(COPY).itemSpacing = 30;
    const yours = await said(before);
    file.again();
    file.stopAfter(n);
    stopped = await draw(after).then(() => false, () => true);
    file.stopAfter(Infinity);
    stops += Number(stopped);
    expect([await drawn(after), inField(at(COPY), "itemSpacing")], String(n)).toEqual([yours, [[30, undefined]]]);
  }
  expect(stops).toBeGreaterThan(10);
});
test("a copy that goes, as its part is drawn after what held it, is given nothing any more", async () => {
  await drawn(having("paddingLeft", plain(16)));
  at(COPY).paddingLeft = 20;
  // The card has words in its place by now, and no Label to wait for.
  const next = having("paddingLeft", { value: 12, tie: "Size and type/few" }, (k) => {
    for (const { tree } of k.components[1].variants) tree.layers![0] = { ...words, name: "label", prop: undefined };
    k.components.reverse();
  });
  await drawn(next);
  expect([at(COPY).type, label().boundVariables.paddingLeft.id]).toEqual(["TEXT", (await variable("Size and type/few")).id]);
});

test("what someone gave a copy is over once it gets a look that has it too", async () => {
  await drawn(showing("Rest"));
  at(COPY).clipsContent = true;
  expect([await drawn(showing("Hover")), at(COPY).clipsContent]).toEqual([[], true]);
  expect([await drawn(showing("Rest")), at(COPY).clipsContent]).toEqual([[], false]);
});

test("what someone gave a copy and took back by hand is its part's, also when the code gives that another value, a token, or none", async () => {
  await drawn(kit);
  const copies = [at(COPY), at("example/label")];
  for (const n of copies) {
    Object.assign(n, { itemSpacing: 40, opacity: 0.5, paddingLeft: 40, fills: [OWN] });
    Object.assign(n, { itemSpacing: 3, opacity: 1, fills: label().fills }).setBoundVariable("paddingLeft", await variable("Size and type/space/2"));
  }
  expect(await said(kit)).toEqual([]);
  const next = boxed({ itemSpacing: { value: 8, tie: "Size and type/space/2" }, opacity: plain(0.8), paddingLeft: plain(8) }, (k) => k.components[0].variants.forEach(({ tree }) => void (tree.fills = [blue])));
  expect(await drawn(next)).toEqual([]);
  const is = (n: Any) => [n.itemSpacing, n.opacity, n.paddingLeft, n.fills[0].color, n.boundVariables.itemSpacing?.id, n.boundVariables.paddingLeft?.id];
  expect([is(label()).slice(0, 3), ...copies.map(is)]).toEqual([[8, expect.closeTo(0.8), 8], is(label()), is(label())]);
});

const notesOn = (n: Any) => n.getSharedPluginDataKeys("nostos").map((k: string) => `${k} ${n.getSharedPluginData("nostos", k)}`).sort();
test("a copy follows its part again once the code's values are put back, by its own name and with its notes", async () => {
  await drawn(kit);
  const copy = at(COPY);
  copy.name = "Mine";
  const notes = notesOn(copy);
  Object.assign(copy, { fills: [OWN], paddingTop: 30, opacity: 0.5 }).resize(90, 70);
  expect(await drawn(kit, true)).toEqual([]);
  expect([copy.name, notesOn(copy), copy.overrides[0].overriddenFields]).toEqual(["Mine", notes, ["name", "pluginData"]]);
  // Someone changes the part now. Its copy goes along, and nothing is said of that.
  Object.assign(label(), { fills: [{ type: "SOLID", color: { r: 0, g: 1, b: 0 } }], opacity: 0.7 });
  expect([copy.fills, copy.opacity, copy.width, copy.height]).toEqual([label().fills, label().opacity, label().width, label().height]);
  expect((await said(kit)).filter((s) => !s.startsWith("yours: Label"))).toEqual([]);
});

test("what someone changed on a layer in a copy, or anything else that isn't named, never goes without a word", async () => {
  const spaced = boxed({ itemSpacing: plain(8) });
  await drawn(spaced);
  const copy = at(COPY);
  for (const besides of [within(copy), ...["reactions", "counterAxisSpacing", "blendMode"].map((f) => ({ id: copy.id, overriddenFields: [f] }))]) {
    copy.opacity = 0.5;
    copy.setBoundVariable("itemSpacing", await variable("Size and type/space/2"));
    copy._besides = [besides];
    expect([await drawn(spaced, true), copy.opacity, copy.boundVariables.itemSpacing, copy._besides]).toEqual([[], 1, undefined, [besides]]);
  }
});

test("a copy someone shows by a variable of theirs goes on doing so when the code's values are put back", async () => {
  await drawn(kit);
  const [copy, group] = [at(COPY), figma.variables.createVariableCollection("Mine")];
  const shown = figma.variables.createVariable("shown", group, "BOOLEAN");
  shown.setValueForMode(group.modes[0].modeId, true);
  copy.setBoundVariable("visible", shown);
  copy.opacity = 0.5;
  await drawn(kit, true);
  expect([copy.opacity, copy.boundVariables.visible?.id]).toEqual([1, shown.id]);
});

test("a copy someone gave a line outside, or a clip, follows its part again once the code's values are put back", async () => {
  await drawn(kit);
  for (const own of [{ strokeAlign: "OUTSIDE" }, { clipsContent: true }]) {
    const copy = Object.assign(at(COPY), own);
    expect([await drawn(kit, true), copy.overrides[0].overriddenFields]).toEqual([[], ["name", "pluginData"]]);
  }
});

test("only a copy someone gave something is let go: one that fills its row is as it was drawn", async () => {
  const filling = withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => void Object.assign(tree.layers![0].fields, { layoutSizingHorizontal: plain("FILL") })));
  await drawn(filling);
  const [light, dark] = [at(COPY), at("card/Theme=Dark/label")];
  const letGo = vi.spyOn(Object.getPrototypeOf(light), "removeOverrides");
  expect([await drawn(filling, true), letGo.mock.contexts]).toEqual([[], []]);
  light.opacity = 0.5;
  expect([await drawn(filling, true), letGo.mock.contexts, light.layoutSizingHorizontal, dark.layoutSizingHorizontal]).toEqual([[], [light], "FILL", "FILL"]);
  letGo.mockRestore();
});

test.each([["row", "HORIZONTAL", {}], ["column", "VERTICAL", {}], ["column, and whose part has a width of its own,", "VERTICAL", { width: plain(60) }]])("a hidden copy that fills its %s fills it again, for good, once the code's values are put back", async (_, layoutMode, own) => {
  // Figma was seen to forget that one it let go of while it was hidden fills its row.
  file = standIn({ fonts: ["Inter Regular", "Inter Bold"], forgets: true });
  (globalThis as Any).figma = file.figma;
  // The code has the dark one hidden, which goes on filling it out of sight.
  const filling = withIn([words], (k) => k.components[1].variants.forEach(({ look, tree }, i) => {
    Object.assign(k.components[0].variants[i].tree.fields, own);
    Object.assign(tree.fields, { layoutMode: plain(layoutMode), width: plain(300) });
    Object.assign(tree.layers![0], { hidden: look.Theme === "Dark", fields: { layoutSizingHorizontal: plain("FILL") } });
  }));
  await drawn(filling);
  const [light, dark] = [at(COPY), at("card/Theme=Dark/label")];
  const { width, height } = light;
  expect(width).toBeGreaterThan(label().width);
  light.visible = false;
  for (const copy of [light, dark]) copy.opacity = 0.5;
  expect(await drawn(filling, true)).toEqual([]);
  dark.visible = true;
  for (const copy of [light, dark]) expect([copy.visible, copy.opacity, copy.layoutSizingHorizontal, copy.width, copy.height]).toEqual([true, 1, "FILL", width, height]);
});

test("a size someone gave a copy in an example stays when the rest is put back", async () => {
  await drawn(kit);
  const example = at("example/label");
  example.resize(90, 70);
  example.opacity = 0.5;
  expect([await drawn(kit, true), example.opacity, example.width, example.height]).toEqual([[], 1, 90, 70]);
});

test("what someone gave a copy is said as it goes, where the code has something else there", async () => {
  await drawn(kit);
  Object.assign(at(COPY), { fills: [OWN], paddingTop: 5 });
  const other = withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => void (tree.layers![0] = box("label"))));
  expect(await said(other)).toEqual([
    "change: Card, Theme=Light, label is now a frame",
    "by hand: Card, Theme=Light, label: top padding was changed by hand from the part's own to 5",
    "by hand: Card, Theme=Light, label: fill was changed by hand from the part's own to #ff0080",
    "change: Card, Theme=Dark, label is now a frame",
  ]);
});

test("a look someone lets fill the set they gave a layout has that size, and its copies no other than it", async () => {
  await drawn(kit);
  Object.assign(at("label"), { layoutMode: "VERTICAL" }).resize(400, 300);
  label().layoutSizingHorizontal = "FILL";
  const its = await said(kit);
  expect(its.filter((s) => !s.startsWith("yours: Label"))).toEqual([]);
  expect([await drawn(kit), label().layoutSizingHorizontal]).toEqual([its, "FILL"]);
});

test("a corner, or a size, someone gave stays when the code goes from one for all to one for each, or gives none", async () => {
  const [one, each, wide, none] = [boxed({ cornerRadius: plain(4) }), boxed({ topLeftRadius: plain(3) }), boxed({ width: plain(90) }), boxed({})];
  const box = () => [label().topLeftRadius, label().bottomRightRadius, Math.round(label().width)];
  await drawn(one);
  label().cornerRadius = 21;
  const were = (by: string) => ["top left radius", "top right radius", "bottom left radius", "bottom right radius"].map((c, i) => `yours: Label, Theme=Light: ${c} was changed by hand from 4 to 21, and in the code to ${i ? 0 : by}`);
  expect([await drawn(each), box().slice(0, 2)]).toEqual([were("3"), [21, 21]]);
  await drawn(each, true);
  label().cornerRadius = 21;
  expect([await drawn(none), box().slice(0, 2)]).toEqual([["yours: Label, Theme=Light: corners were changed by hand from 3 and 0 and 0 and 0 to 21, and in the code to 0"], [21, 21]]);
  await drawn(none, true);
  // It hugged until now, so the size is all theirs.
  label().resize(61, label().height);
  label().layoutSizingVertical = "HUG";
  expect([await drawn(wide), box()[2]]).toEqual([["yours: Label, Theme=Light: width was changed by hand from hug contents to 61, and in the code to 90"], 61]);
  await drawn(wide, true);
  label().resize(99, label().height);
  label().layoutSizingVertical = "HUG";
  expect([await drawn(none), box()[2]]).toEqual([["yours: Label, Theme=Light: horizontal resizing was changed by hand from 90 to fixed, and in the code to hug contents"], 99]);
});

test("words someone gave a width stay so when the code gives them one, and have as many lines as go in it", async () => {
  await drawn(kit);
  const own = at(`${LABEL}/words`);
  await figma.loadFontAsync(own.fontName);
  own.resize(12, 50);
  const cut = withIn([{ ...words, fields: { width: plain(30), textTruncation: plain("ENDING"), maxLines: plain(1) } }]);
  expect(await drawn(cut)).toEqual([
    "yours: Label, Theme=Light, words: width was changed by hand from auto width to 12, and in the code to 30",
    "yours: Label, Theme=Light, words: resizing was changed by hand from auto width to fixed size, and in the code to auto height",
  ]);
  expect([own.width, own.height]).toEqual([12, 50]);
});

test("a layer someone deleted stays away when its look gets a longer name", async () => {
  const sized = withIn([words, box("dot")], (k) => {
    for (const v of k.components[0].variants) v.look.Size = "Small";
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) if (l.look) l.look.Size = "Small";
  });
  await drawn(withIn([words, box("dot")]));
  at(`${LABEL}/dot`).remove();
  expect(await drawn(sized)).toEqual(["yours: Label, Theme=Light, Size=Small, dot was deleted by hand"]);
  expect(at("label/Theme=Light, Size=Small").children.map((n: Any) => n.name)).toEqual(["words"]);
});

test("a copy's words are the code's again when its look was deleted and their property has another name by now", async () => {
  const named = (name: string, first: string) => withIn([{ ...words, prop: name, words: first }], (k) => {
    k.components[0].props = [{ name, kind: "TEXT", default: first }];
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) if (l.set) l.set = { [name]: "Two" };
  });
  await drawn(named("Words", "New"));
  label().remove();
  expect(await drawn(named("Text", "Newer"))).toEqual([]);
  expect(Object.values(at("card/Theme=Light/label").componentProperties as Any).find((p: Any) => p.type === "TEXT")).toMatchObject({ value: "Two" });
});

test("a line under words whose style someone deleted as well is still theirs", async () => {
  const own = withIn([{ ...words, prop: undefined, words: "Off" }], (k) => {
    k.components[0].props = [];
    for (const l of [...k.components[1].variants.flatMap((v) => v.tree.layers!), ...k.examples.map((e) => e.tree)]) delete l.set;
  });
  await drawn(own);
  at(`${LABEL}/words`).textDecoration = "UNDERLINE";
  (await style()).remove();
  expect(await drawn(own)).toEqual(["yours: Label, Theme=Light, words: decoration was changed by hand from none to underline"]);
  expect(at(`${LABEL}/words`).textDecoration).toBe("UNDERLINE");
});

const withToken = (key: string, value: number, scopes: Any[], change: (k: Kit) => void) => withIn([words], (k) => {
  k.variables.push({ key: `Size and type/${key}`, collection: "Size and type", name: key, type: "FLOAT", value, css: `--${key}`, code: String(value), from: `--${key}`, about: "", scopes });
  change(k);
});
test("a ring keeps its distance when someone makes its line's token thicker: they didn't move it", async () => {
  const ringed = withToken("line", 2, ["STROKE_FLOAT"], (k) => k.components[0].variants.forEach((v) => v.tree.layers!.push(ring({ value: 2, tie: "Size and type/line" }, 4))));
  await drawn(ringed);
  put(await variable("Size and type/line"), 5);
  const yours = "yours: line in Size and type was changed by hand from 2 to 5";
  expect(await said(ringed)).toEqual([yours, ...["Light", "Dark"].flatMap((t) => ["left and right", "above and below"].map((way) => `change: Label, Theme=${t}, ring: distance ${way} goes from 1 to 4`))]);
  expect(await drawn(ringed)).toEqual([yours]);
  const it = at(`${LABEL}/ring`);
  expect([it.x, it.width - it.parent.width]).toEqual([-9, 18]);
});

type Sides = Partial<Record<"left" | "right" | "middleX" | "top" | "bottom" | "middleY", number>>;
/** How far something out of its row is from these sides. */
const standsAt = (n: Any, sides: Sides) => {
  const [x, y] = [n.parent.width - n.width, n.parent.height - n.height];
  const all = { left: n.x, right: x - n.x, middleX: n.x - x / 2, top: n.y, bottom: y - n.y, middleY: n.y - y / 2 };
  return Object.fromEntries(Object.keys(sides).map((side) => [side, Math.round(all[side as "left"] * 100) / 100]));
};
const asFar = (sides: Sides) => Object.fromEntries(Object.entries(sides).map(([side, by]) => [side, plain(by)]));
/** The small kit with some more words, out of the row, as far from its sides as this says. */
const counted = (sides: Sides, lined = "LEFT") => withIn([words, { ...words, name: "count", prop: undefined, words: "3", place: "own", fields: { ...asFar(sides), textAlignHorizontal: plain(lined) } }]);
const COUNT = `${LABEL}/count`;
const NOBODYS = [["the right and the bottom", { right: 10, bottom: 4 }], ["the middle", { middleX: 6, middleY: 2 }], ["the left and the top", { left: 7, top: 3 }]] as const;
test.each(["words", "a hidden copy"].flatMap((what) => NOBODYS.map(([side, by]) => [what, side, by] as const)))("%s kept to %s stay as far from there as someone changes their text style: nobody moved them", async (what, _, sides) => {
  const copy = what !== "words";
  const placed = copy ? withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => void Object.assign(tree.layers![0], { place: "own", fields: asFar(sides) }))) : counted(sides);
  await drawn(placed);
  const it = at(copy ? COPY : COUNT);
  const { width, height } = it;
  const yours = copy ? ["yours: Card, Theme=Light, label: visibility was changed by hand from shown to hidden"] : [];
  if (copy) it.visible = false;
  for (const [size, back] of [[28, false], [21, false], [35, true]] as const) {
    Object.assign(await style(), { fontSize: size, lineHeight: { unit: "PIXELS", value: size + 9 } });
    const list = ["font size", "line height"].map((its, i) => `yours: The text style Body: ${its} was changed by hand from ${[14, 20][i]} to ${size + 9 * i}`).concat(yours);
    expect((await said(placed)).filter((s) => !s.startsWith("change: "))).toEqual(list);
    // A hidden copy with words of its own is as large as it was, until it is shown.
    const larger = !back && !copy;
    expect([await drawn(placed, back), standsAt(it, sides), it.width > width, it.height > height]).toEqual([back ? [] : list, sides, larger, larger]);
  }
});

test.each(NOBODYS)("a copy that someone hid, and shows again once its words are larger, stays as far from %s: nobody moved it", async (_, sides) => {
  const placed = withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => void Object.assign(tree.layers![0], { place: "own", fields: asFar(sides) })));
  await drawn(placed);
  const it = at(COPY);
  const { width } = it;
  it.visible = false;
  (await style()).fontSize = 28;
  await drawn(placed);
  it.visible = true;
  const list = ["yours: The text style Body: font size was changed by hand from 14 to 28"];
  expect((await said(placed)).filter((s) => !s.startsWith("change: "))).toEqual(list);
  expect([await drawn(placed), standsAt(it, sides), it.width > width]).toEqual([list, sides, true]);
});

test("words someone writes out of the row stay as far from their side, whichever they are lined up with: nobody moved them", async () => {
  for (const [sides, lined, up] of [[{ right: 10, bottom: 4 }, "LEFT", "TOP"], [{ left: 7, top: 3 }, "RIGHT", "BOTTOM"], [{ left: 7, bottom: 4 }, "CENTER", "CENTER"], [{ middleX: 6, middleY: 2 }, "RIGHT", "BOTTOM"], [{ right: 10.1, top: 3.3 }, "CENTER", "CENTER"]] as const) {
    file = standIn({ fonts: ["Inter Regular", "Inter Bold"] });
    (globalThis as Any).figma = file.figma;
    const placed = counted(sides, lined);
    await drawn(placed);
    // How they are lined up from top to bottom is not the code's: only someone at work in Figma changes that.
    const it = Object.assign(at(COUNT), { textAlignVertical: up });
    it.characters = "3 of 12\nand more";
    const list = ["yours: Label, Theme=Light, count: words were changed by hand from 3 to 3 of 12\nand more"];
    expect((await said(placed)).filter((s) => !s.startsWith("change: "))).toEqual(list);
    expect([await drawn(placed), standsAt(it, sides)]).toEqual([list, sides]);
  }
});

test("what someone moves, or makes larger, out of the row is theirs, also as its text style changes", async () => {
  const placed = counted({ right: 10, bottom: 4 });
  await drawn(placed);
  (await style()).fontSize = 28;
  at(COUNT).x -= 20;
  const { x } = at(COUNT);
  const moved = ["yours: The text style Body: font size was changed by hand from 14 to 28", "yours: Label, Theme=Light, count: distance from the right was changed by hand from 10 to 22"];
  expect((await said(placed)).filter((s) => !s.startsWith("change: "))).toEqual(moved);
  expect([await drawn(placed), at(COUNT).x]).toEqual([moved, x]);
  // A box that is made larger by its far edge comes nearer to that side.
  const dot = withIn([words, { ...box("dot"), place: "own", fields: { ...box("dot").fields, right: plain(10), top: plain(4) } }]);
  await drawn(dot, true);
  const it = at(`${LABEL}/dot`);
  it.resize(12, 8);
  const larger = ["width was changed by hand from 8 to 12", "distance from the right was changed by hand from 10 to 6"].map((s) => `yours: Label, Theme=Light, dot: ${s}`);
  expect(await drawn(dot)).toEqual(expect.arrayContaining(larger));
  expect([it.width, standsAt(it, { right: 6 })]).toEqual([12, { right: 6 }]);
  const copy = withIn([words], (k) => k.components[1].variants.forEach(({ tree }) => void Object.assign(tree.layers![0], { place: "own", fields: asFar({ right: 10, top: 4 }) })));
  await drawn(copy, true);
  const its = at(COPY);
  its.resize(its.width + 4, its.height);
  const wider = ["horizontal resizing was changed by hand from the part's own to fixed", "distance from the right was changed by hand from 10 to 6"].map((s) => `yours: Card, Theme=Light, label: ${s}`);
  expect(await drawn(copy)).toEqual(expect.arrayContaining(wider));
  expect(standsAt(its, { right: 6 })).toEqual({ right: 6 });
});

test("a style that is put on a weight someone changed is drawn in that", async () => {
  const tied = (on: boolean) => withToken("weight", 400, ["FONT_WEIGHT"], (k) => void (k.textStyles[0].fields.fontWeight = on ? { value: 400, tie: "Size and type/weight" } : plain(400)));
  await drawn(tied(false));
  put(await variable("Size and type/weight"), 700);
  expect(await drawn(tied(true))).toEqual(["yours: weight in Size and type was changed by hand from 400 to 700"]);
  expect((await style()).fontName).toMatchObject({ family: "Inter", style: "Bold" });
});

test("a Draw stopped at any point leaves nothing that reads as someone's, and what is someone's stays theirs", async () => {
  const first = withIn([words, box("dot"), ring(plain(1), 2), icon(HEART, red)]);
  /** Several values of one thing, so that a stop can come between them. */
  const own = (k: Kit, n: number) => {
    for (const v of k.components[0].variants) Object.assign(v.tree.fields, { paddingTop: plain(n), paddingBottom: plain(n + 1), opacity: plain(n / 10), cornerRadius: plain(n) });
    Object.assign(k.textStyles[0].fields, { lineHeight: plain(20 + n), letterSpacing: plain(n / 10) });
  };
  const second = withIn([ring(plain(2), 3), words, box("dot", 12), icon(HEART.replace("8V8", "8V9"), blue)], (k) => {
    own(k, 4);
    Object.assign(k.variables[2], { value: 12, code: "0.75rem" });
    k.textStyles[0].fields.fontSize = plain(16);
    k.textStyles[0].fields.fontWeight = plain(700);
    k.components[1].variants.forEach((v, i) => (v.tree.layers![0].look = { Theme: (["Dark", "Light"] as const)[i] }));
  });
  const third = withIn([words, box("dot", 20), ring(plain(3), 1), icon(HEART, blue)], (k) => {
    own(k, 6);
    Object.assign(k.variables[2], { value: 16, code: "1rem" });
    k.textStyles[0].fields.fontSize = plain(18);
  });
  const yours = "yours: Label, Theme=Light: gap was changed by hand from 3 to 9";
  for (const [how, least] of [["stopAfter", 10], ["refuseAfter", 20]] as const) {
    let stops = 0;
    for (let n = 0, stopped = true; stopped; n++) {
      file = standIn();
      (globalThis as Any).figma = file.figma;
      await draw(first);
      label().itemSpacing = 9;
      file.again();
      file[how](n);
      stopped = await draw(second).then(() => false, () => true);
      file[how](Infinity);
      stops += Number(stopped);
      expect((await said(third)).filter((s) => /^(yours|by hand)/.test(s)), `${how} ${n}`).toEqual([yours]);
      expect(await drawn(third), `${how} ${n}`).toEqual([yours]);
    }
    expect(stops, how).toBeGreaterThan(least);
  }
});

test("a value Figma keeps otherwise than it was given is nobody's change, and the code's next one is drawn", async () => {
  const thin = (opacity: number) => boxed({ opacity: plain(opacity) });
  let proto = Object.getPrototypeOf(figma.createRectangle());
  figma.currentPage.children[0].remove();
  while (!Object.getOwnPropertyDescriptor(proto, "opacity")) proto = Object.getPrototypeOf(proto);
  const { get, set } = Object.getOwnPropertyDescriptor(proto, "opacity")!;
  Object.defineProperty(proto, "opacity", { configurable: true, get, set(v: number) { set!.call(this, Math.round(v * 10) / 10); } });
  await drawn(thin(0.55));
  expect(await said(thin(0.55))).toEqual(["change: Label, Theme=Light: opacity goes from 0.6 to 0.55", "change: Label, Theme=Dark: opacity goes from 0.6 to 0.55"]);
  await drawn(thin(0.8));
  expect(label().opacity).toBeCloseTo(0.8);
  expect(await said(thin(0.8))).toEqual([]);
});

test("a value they typed is theirs until the code has a token that comes to it, which then goes on", async () => {
  const spaced = (tie: string, value: number) => withToken("space/4", 16, ["GAP"], (k) => k.components[0].variants.forEach((v) => void (v.tree.fields.paddingLeft = { value, tie: `Size and type/${tie}` })));
  await drawn(spaced("space/2", 8));
  label().paddingLeft = 16;
  expect(await drawn(spaced("space/2", 8))).toEqual(["yours: Label, Theme=Light: left padding was changed by hand from space/2 to 16"]);
  expect(await said(spaced("space/4", 16))).toEqual(["change: Label, Theme=Light: left padding goes from 16 to space/4", "change: Label, Theme=Dark: left padding goes from space/2 to space/4"]);
  expect(await drawn(spaced("space/4", 16))).toEqual([]);
  expect(label().boundVariables.paddingLeft.id).toBe((await variable("Size and type/space/4")).id);
  // Where they changed that token too, theirs is what it comes to: this one was untied, to stay as it is.
  label().setBoundVariable("paddingLeft", null);
  put(await variable("Size and type/space/4"), 20);
  const both = ["yours: space/4 in Size and type was changed by hand from 16 to 20", "yours: Label, Theme=Light: left padding was changed by hand from space/4 to 16"];
  expect([await said(spaced("space/4", 16)), await drawn(spaced("space/4", 16))]).toEqual([both, both]);
});

test("a line someone took away is over once the code's is see-through, and stays away as long as the code is as it was", async () => {
  const lined = (a: number) => boxed({}, (k) => k.components[0].variants.forEach((v) => void (v.tree.strokes = [{ value: { ...red.value, a }, plain: "label.css" }])));
  await drawn(lined(1));
  label().strokes = [];
  const [from, to] = ["yours: Label, Theme=Light: line was changed by hand from #ff0000 to nothing", "#ff0000 at 0%"];
  expect(await drawn(lined(1))).toEqual([from]);
  expect(await said(lined(0.5))).toContain(`${from}, and in the code to #ff0000 at 50%`);
  expect(await said(lined(0))).toEqual([`change: Label, Theme=Light: line goes from nothing to ${to}`, `change: Label, Theme=Dark: line goes from #ff0000 to ${to}`]);
  expect(await drawn(lined(0))).toEqual([]);
  // One that nobody sees keeps a room in its row, and so can be taken away as well.
  label().strokes = [];
  expect(await drawn(lined(0))).toEqual([`yours: Label, Theme=Light: line was changed by hand from ${to} to nothing`]);
});

describe("a token or a text style someone made", () => {
  const GAP = "Size and type/space/4";
  /** The code with one token more, which the Label's padding is tied to in both themes. */
  const spaced = (name: string, value = 16) => withToken(name, value, ["GAP"], (k) => {
    k.variables.at(-1)!.css = `--${name.replace("/", "-")}`;
    for (const v of k.components[0].variants) v.tree.fields.paddingLeft = { value, tie: `Size and type/${name}` };
  });
  const mine = async (name: string, value: Any, group: string): Promise<Any> => {
    const v: Any = figma.variables.createVariable(name, (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.name === group)!, typeof value === "number" ? "FLOAT" : "COLOR");
    put(v, value);
    return v;
  };
  const named = async () => (await figma.variables.getLocalVariablesAsync()).map((v) => v.name).sort();

  test("it goes on as the code's once the code has one of its name, with all that is tied to it", async () => {
    await drawn(kit);
    const room = await mine("Space 4", 16, "Colour dark");
    label().setBoundVariable("paddingLeft", room);
    expect(await said(spaced("space/4"))).toEqual([
      "change: space/4 in Size and type: Space 4, which someone made, is the code's from now on",
      "make: Foundations: Space, space/4",
      "change: Label, Theme=Dark: left padding goes from space/2 to space/4",
    ]);
    expect(await drawn(spaced("space/4"))).toEqual([]);
    expect([room.name, keyOf(room), label().boundVariables.paddingLeft.id, at("label/Theme=Dark").boundVariables.paddingLeft.id]).toEqual(["space/4", GAP, room.id, room.id]);
    expect([room.scopes, room.codeSyntax.WEB]).toEqual([["GAP"], "var(--space-4)"]);
    expect((await named()).filter((n) => n.startsWith("space/4"))).toEqual(["space/4"]);
    // From then on it follows the code.
    expect(await drawn(spaced("space/4", 20))).toEqual([]);
    expect(valueOf(room)).toBe(20);
  });

  test("what they have in it by then is theirs, and so is what they wrote about it", async () => {
    await drawn(kit);
    const room = await mine("space/4", 18, "Size and type");
    room.description = "For cards";
    label().setBoundVariable("paddingLeft", room);
    const yours = ["yours: space/4 in Size and type was changed by hand from 16 to 18", "yours: space/4 in Size and type: description was changed by hand"];
    expect(await drawn(spaced("space/4"))).toEqual(yours);
    expect([valueOf(room), room.description]).toEqual([18, "For cards"]);
    expect(await drawn(spaced("space/4"), true)).toEqual([]);
    expect(valueOf(room)).toBe(16);
  });

  test("of two with that name neither is the code's: it gets one of its own", async () => {
    await drawn(kit);
    const all = [await mine("space/4", 16, "Colour dark"), await mine("Space/4", 16, "Colour light")];
    expect((await said(spaced("space/4")))[0]).toBe("make: space/4 in Size and type");
    expect(await drawn(spaced("space/4"))).toEqual([]);
    expect(all.map((v) => keyOf(v))).toEqual(["", ""]);
  });

  test("a colour goes on in its own theme only, and not where it has the other's value", async () => {
    const sunny = (dark: Any) => withIn([words], (k) => {
      const [light, night] = k.variables;
      for (const [v, value] of [[light, red.value], [night, dark]] as const) k.variables.push({ ...v, key: v.key.replace("brand", "sun"), name: "color/sun", value, css: "--sun", code: "red", from: "--sun" });
      for (const { look, tree } of k.components[0].variants) tree.fills = [{ value: look.Theme === "Light" ? red.value : dark, tie: `Colour ${look.Theme.toLowerCase()}/color/sun` }];
    });
    const paint = (v: Any) => figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v);
    for (const dark of [blue.value, red.value]) {
      file = standIn({ fonts: ["Inter Regular", "Inter Bold"] });
      (globalThis as Any).figma = file.figma;
      await drawn(kit);
      // Figma put the light look's new colour with the dark ones.
      const sun = await mine("color/sun", red.value, "Colour dark");
      label().fills = [paint(sun)];
      expect((await said(sunny(dark))).filter((s) => !/^(make|change)/.test(s))).toEqual([]);
      expect(await drawn(sunny(dark))).toEqual([]);
      expect(label().fills[0].boundVariables.color.id).toBe((await variable("Colour light/color/sun")).id);
      expect(at("label/Theme=Dark").fills[0].boundVariables.color.id).toBe((await variable("Colour dark/color/sun")).id);
      // Theirs is as it was, and what they drew with it.
      expect([valueOf(sun), keyOf(sun)]).toEqual([red.value, dark === red.value ? "Colour dark/color/sun" : ""]);
    }
  });

  test("where the code has another name for it, a part goes on with the code's as soon as that comes to the same", async () => {
    await drawn(kit);
    const room = await mine("mine", 16, "Size and type");
    label().setBoundVariable("paddingLeft", room);
    // The code hasn't changed: theirs is their choice, whatever it comes to.
    for (const value of [16, 8]) {
      put(room, value);
      expect(await drawn(kit)).toEqual(["yours: Label, Theme=Light: left padding was changed by hand from space/2 to mine"]);
    }
    expect(await said(spaced("gap/large", 16))).toContain("yours: Label, Theme=Light: left padding was changed by hand from space/2 to mine, and in the code to gap/large");
    put(room, 16);
    expect(await said(spaced("gap/large", 16))).toContain("change: Label, Theme=Light: left padding goes from mine to gap/large");
    expect(await drawn(spaced("gap/large", 16))).toEqual([]);
    expect(label().boundVariables.paddingLeft.id).toBe((await variable("Size and type/gap/large")).id);
    // Then it is no longer for the code to take.
    file.again();
    expect((await yoursOf(spaced("gap/large", 16))).changes).toEqual([]);
    label().setBoundVariable("paddingLeft", room);
    file.again();
    expect((await yoursOf(spaced("gap/large", 16))).changes.map((c) => c.keys[0])).toEqual(["own/Size and type/mine", LABEL]);
    // Taken off again it is as before, and with another value it is another.
    expect(await drawn(spaced("gap/large", 16), true)).toEqual([]);
    file.again();
    expect((await yoursOf(spaced("gap/large", 16))).changes).toEqual([]);
    put(room, 17);
    file.again();
    expect((await yoursOf(spaced("gap/large", 16))).changes.map((c) => c.keys[0])).toEqual(["own/Size and type/mine"]);
  });

  test("the other theme's token of the same colour is a slip that nobody sees: the code's is put in its place", async () => {
    const grey = withIn([words], (k) => k.variables.slice(0, 2).forEach((v) => void Object.assign(v, { value: blue.value, code: "blue" })));
    await drawn(grey);
    const paint = async (key: string) => figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", await variable(key));
    label().fills = [await paint("Colour dark/color/brand")];
    expect(await said(grey)).toEqual(["change: Label, Theme=Light: fill goes from the dark theme's color/brand to color/brand"]);
    expect(await drawn(grey)).toEqual([]);
    expect(label().fills[0].boundVariables.color.id).toBe((await variable("Colour light/color/brand")).id);
  });

  test("words someone set another way are in the code's style as soon as that sets them so", async () => {
    const styled = (change: (k: Kit) => void) => withIn([words], change);
    const inSmall = styled((k) => {
      k.textStyles.push({ ...k.textStyles[0], key: "style/Small", name: "Small", fields: { ...k.textStyles[0].fields, fontSize: plain(12) } });
      for (const v of k.components[0].variants) v.tree.layers![0].style = "style/Small";
    });
    const own = async () => {
      const s: Any = figma.createTextStyle();
      Object.assign(s, { name: "Caption", fontName: { family: "Inter", style: "Regular" }, fontSize: 12, lineHeight: { unit: "PIXELS", value: 20 } });
      return s;
    };
    for (const how of ["typed", "a style of theirs"]) {
      file = standIn({ fonts: ["Inter Regular", "Inter Bold"] });
      (globalThis as Any).figma = file.figma;
      await drawn(kit);
      if (how === "typed") label().children[0].fontSize = 12;
      else await label().children[0].setTextStyleIdAsync((await own()).id);
      const to = how === "typed" ? "none of the kit's" : "Caption";
      expect(await drawn(kit), how).toEqual([`yours: Label, Theme=Light, words: text style was changed by hand from Body to ${to}`]);
      // Another size in the code is another choice.
      const other = structuredClone(inSmall);
      other.textStyles[1].fields.fontSize = plain(13);
      expect(await said(other), how).toContain(`yours: Label, Theme=Light, words: text style was changed by hand from Body to ${to}, and in the code to Small`);
      expect(await said(inSmall), how).toEqual(["make: The text style Small", "make: Foundations: Text styles, Small", `change: Label, Theme=Light, words: text style goes from ${to} to Small`, "change: Label, Theme=Dark, words: text style goes from Body to Small"]);
      expect(await drawn(inSmall), how).toEqual([]);
      expect(label().children[0].textStyleId, how).toBe(((await figma.getLocalTextStylesAsync()).find((s) => keyOf(s) === "style/Small") as Any).id);
    }
  });

  test("a text style of theirs goes on as the code's new one of its name", async () => {
    await drawn(kit);
    const small: Any = figma.createTextStyle();
    Object.assign(small, { name: "small", fontName: { family: "Inter", style: "Regular" }, fontSize: 11, lineHeight: { unit: "PIXELS", value: 20 } });
    await label().children[0].setTextStyleIdAsync(small.id);
    const next = withIn([words], (k) => {
      k.textStyles.push({ ...k.textStyles[0], key: "style/Small", name: "Small", fields: { ...k.textStyles[0].fields, fontSize: plain(12) } });
      for (const v of k.components[0].variants) v.tree.layers![0].style = "style/Small";
    });
    expect(await said(next)).toEqual([
      "change: The text style Small: small, which someone made, is the code's from now on",
      "yours: The text style Small: font size was changed by hand from 12 to 11",
      "make: Foundations: Text styles, Small",
      "change: Label, Theme=Dark, words: text style goes from Body to Small",
    ]);
    expect(await drawn(next)).toEqual(["yours: The text style Small: font size was changed by hand from 12 to 11"]);
    expect([label(), at("label/Theme=Dark")].map((l) => l.children[0].textStyleId)).toEqual([small.id, small.id]);
  });

  test("a heading of the page that they put in one stays in it, whatever the kit's boldest font is by then", async () => {
    await drawn(kit);
    const heading = at("label/heading");
    const theirs: Any = figma.createTextStyle();
    Object.assign(theirs, { name: "Mine", fontName: heading.fontName, fontSize: 40, textDecoration: "UNDERLINE" });
    await heading.setTextStyleIdAsync(theirs.id);
    const bold = withIn([words], (k) => void (k.textStyles[0].fields.fontWeight = plain(700)));
    const yours = ["yours: Label: its heading: text style was changed by hand from none to Mine"];
    expect((await said(bold)).filter((s) => s.includes("its heading"))).toEqual(yours);
    expect(await drawn(bold)).toEqual(yours);
    expect([heading.textStyleId, heading.fontName.style, heading.fontSize]).toEqual([theirs.id, "Regular", 40]);
    expect(await drawn(bold, true)).toEqual([]);
    expect([heading.textStyleId, heading.fontName.style, heading.fontSize, heading.textDecoration]).toEqual(["", "Bold", 28, "NONE"]);
  });
  test("a Draw that is stopped while it takes one over leaves it theirs or the code's, with nothing lost", async () => {
    for (const [how, least] of [["stopAfter", 2], ["refuseAfter", 3]] as const) {
      let stops = 0;
      for (let n = 0, stopped = true; stopped; n++) {
        file = standIn();
        (globalThis as Any).figma = file.figma;
        await draw(kit);
        const room = await mine("Space/4", 18, "Size and type");
        label().setBoundVariable("paddingLeft", room);
        file.again();
        file[how](n);
        stopped = await draw(spaced("space/4")).then(() => false, () => true);
        file[how](Infinity);
        stops += Number(stopped);
        const yours = ["yours: space/4 in Size and type was changed by hand from 16 to 18"];
        expect((await said(spaced("space/4"))).filter((s) => /^(yours|by hand)/.test(s)), `${how} ${n}`).toEqual(yours);
        expect(await drawn(spaced("space/4")), `${how} ${n}`).toEqual(yours);
        expect([valueOf(room), label().boundVariables.paddingLeft.id], `${how} ${n}`).toEqual([18, room.id]);
      }
      expect(stops, how).toBeGreaterThan(least);
    }
  });
});

describe("a look someone made", () => {
  const rest = inStates(kit);
  /** The code once it has that look, with these fields in it. */
  const pressed = (fields: Layer["fields"] = {}) => {
    const k = inStates(kit, ["Rest", "Hover", "Pressed"]);
    for (const v of k.components[0].variants) if (v.look.State === "Pressed") Object.assign(v.tree.fields, fields);
    return k;
  };
  const doubled = (name = "Theme=Light, State=Pressed", of = "Theme=Light, State=Rest") => Object.assign(at(`label/${of}`).double(), { name });

  test("a copy that shows it goes on showing it, also when that look has the same as the code's", async () => {
    await drawn(rest);
    const mine = doubled();
    at("card/Theme=Light/label").swapComponent(mine);
    expect(await drawn(rest)).toEqual(["yours: Card, Theme=Light, label: look was changed by hand from label/Theme=Light, State=Rest to label/Theme=Light, State=Pressed"]);
    expect((await at("card/Theme=Light/label").getMainComponentAsync()).id).toBe(mine.id);
    expect(await drawn(rest, true)).toEqual([]);
    expect((await at("card/Theme=Light/label").getMainComponentAsync()).id).toBe(at("label/Theme=Light, State=Rest").id);
  });

  test("a copy they gave a look of their own double of the whole part stays on that, and so does one of a part they made", async () => {
    await drawn(rest);
    const twin = at("label").double();
    const [light, dark] = ["Light", "Dark"].map((t) => at(`card/Theme=${t}/label`));
    light.swapComponent(twin.children[0]);
    const badge = Object.assign(figma.createComponent(), { name: "Badge" });
    figma.root.children[0].appendChild(badge);
    dark.swapComponent(badge);
    const says = ["Light", "Dark"].map((t) => `yours: Card, Theme=${t}, label: look was changed by hand from label/Theme=${t}, State=Rest to a part the code doesn't have`);
    expect(await drawn(rest)).toEqual(expect.arrayContaining(says));
    expect([(await light.getMainComponentAsync()).id, (await dark.getMainComponentAsync()).id]).toEqual([twin.children[0].id, badge.id]);
  });

  test("it goes on as the code's new one of its name: what shows it stays on it, and what they did in it is theirs", async () => {
    await drawn(rest);
    const mine = doubled("Theme=Light, State=pressed");
    mine.paddingLeft = 12;
    mine.children[0].opacity = 0.5;
    const copy = mine.createInstance();
    figma.root.children[0].appendChild(copy);
    const next = pressed({ paddingLeft: plain(12), itemSpacing: plain(9) });
    const all = await said(next);
    expect(all).toContain("change: Label, Theme=Light, State=Pressed: Theme=Light, State=pressed, which someone made, is the code's from now on");
    expect(all).toContain("make: Label, Theme=Dark, State=Pressed");
    expect(all).not.toContain("make: Label, Theme=Light, State=Pressed");
    // What the code gave it since is the code's, and what only they did is theirs.
    expect(all).toContain("change: Label, Theme=Light, State=Pressed: gap goes from 3 to 9");
    const yours = ["yours: Label, Theme=Light, State=Pressed, words: opacity was changed by hand from 1 to 0.5"];
    expect(await drawn(next)).toEqual(yours);
    const its = at("label/Theme=Light, State=Pressed");
    expect([its.id, its.name, its.itemSpacing, its.children[0].opacity, (await copy.getMainComponentAsync())?.id]).toEqual([mine.id, "Theme=Light, State=Pressed", 9, 0.5, mine.id]);
    // The one it was made from is there as before, and so are its name on the page and the copies of it.
    expect([at("label/Theme=Light, State=Rest").id === mine.id, at("label").children.length, at("label/name/Theme=Light, State=Rest").characters]).toEqual([false, 6, "Rest"]);
    expect((await yoursOf(next)).changes.map((c) => c.keys)).toEqual([["label/Theme=Light, State=Pressed/words"]]);
  });

  test("it goes on too where the code's has a property more by then, as the one it was made from does", async () => {
    await drawn(rest);
    const mine = doubled();
    mine.paddingLeft = 12;
    const sized = inStates(pressed(), ["Small", "Large"], "Size");
    const first = at("label/Theme=Light, State=Rest");
    const all = await drawn(sized);
    expect(all).toContain("yours: Label, Theme=Light, State=Pressed, Size=Small: left padding was changed by hand from space/2 to 12");
    expect([at("label/Theme=Light, State=Pressed, Size=Small").id, at("label/Theme=Light, State=Rest, Size=Small").id, at("label").children.length]).toEqual([mine.id, first.id, 12]);
  });

  test("it loses a property that the code takes from all, keeps the rest of its name, and goes on as the code's all the same", async () => {
    const sized = (k: Kit) => inStates(k, ["Small", "Large"], "Size");
    await drawn(sized(rest));
    const [mine, other] = [doubled("Theme=Light, State=Pressed, Size=Small", "Theme=Light, State=Rest, Size=Small"), doubled("Theme=Light, State=Odd, Size=Small", "Theme=Light, State=Rest, Size=Small")];
    mine.paddingLeft = 12;
    const all = await drawn(pressed());
    expect(all).toContain("yours: Label, Theme=Light, State=Pressed: left padding was changed by hand from space/2 to 12");
    expect([at("label/Theme=Light, State=Pressed").id, mine.name, other.name]).toEqual([mine.id, "Theme=Light, State=Pressed", "Theme=Light, State=Odd"]);
  });

  test("of two that could be the code's by their names, the one with the very name is, and of two alike none", async () => {
    await drawn(rest);
    const [very, near] = [doubled(), doubled("Theme=Light, State=pressed")];
    await drawn(pressed());
    expect([at("label/Theme=Light, State=Pressed").id, near.name, at("label").children.length]).toEqual([very.id, "Theme=Light, State=pressed", 7]);
    file = standIn();
    (globalThis as Any).figma = file.figma;
    await drawn(rest);
    const both = [doubled("Theme=Light, State=PRESSED"), doubled("Theme=Light, State=pressed")];
    await drawn(pressed());
    expect([both.some((n) => n.id === at("label/Theme=Light, State=Pressed").id), both.map((n) => n.name)]).toEqual([false, ["Theme=Light, State=PRESSED", "Theme=Light, State=pressed"]]);
  });

  test("a Draw that is stopped while it takes one over leaves it as it is, and the next one goes on", async () => {
    for (const [how, least] of [["stopAfter", 2], ["refuseAfter", 3]] as const) {
      let stops = 0;
      for (let n = 0, stopped = true; stopped; n++) {
        file = standIn();
        (globalThis as Any).figma = file.figma;
        await draw(rest);
        const mine = doubled();
        mine.paddingLeft = 12;
        file.again();
        file[how](n);
        stopped = await draw(pressed()).then(() => false, () => true);
        file[how](Infinity);
        stops += Number(stopped);
        const yours = ["yours: Label, Theme=Light, State=Pressed: left padding was changed by hand from space/2 to 12"];
        expect(await drawn(pressed()), `${how} ${n}`).toEqual(yours);
        expect([at("label/Theme=Light, State=Pressed").id, mine.paddingLeft, at("label").children.length], `${how} ${n}`).toEqual([mine.id, 12, 6]);
      }
      expect(stops, how).toBeGreaterThan(least);
    }
  });
});
