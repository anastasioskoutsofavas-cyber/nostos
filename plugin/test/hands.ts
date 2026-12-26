// What people do to a drawn file by hand, at random, for the tests of what stays theirs. The same number gives the same.
import { keyOf } from "../src/keys.ts";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const RED = { type: "SOLID", color: { r: 1, g: 0, b: 0.5 } };

/** One thing that was done: to what, what it was called, and how that reads by now. */
export interface Done { thing: Any; key: string; did: string; reads: () => string }

/** What can be done to a thing. Each gives back how to read what it changed, or nothing where that can't be done to it. */
export const HANDS: Record<string, (n: Any, random: () => number, file: File) => (() => unknown) | void> = {};
const number = (field: string, own: number[], when: (n: Any) => boolean = () => true) => {
  HANDS[field] = (n, random) => {
    if (n[field] === undefined || !when(n)) return;
    n[field] = own[Math.floor(random() * own.length)];
    return () => [n[field], n.boundVariables?.[field]?.id];
  };
};
/** Paints by what they are tied to, or by their own colour. */
const paints = (all: Any[]) => all.map((p) => p.boundVariables?.color?.id ?? p.color ?? p.type);
const isRow = (n: Any) => ["HORIZONTAL", "VERTICAL"].includes(n.layoutMode);
const inRow = (n: Any) => n.parent && isRow(n.parent) && n.layoutPositioning !== "ABSOLUTE";
for (const f of ["paddingLeft", "paddingTop", "itemSpacing"]) number(f, [11, 13], isRow);
number("cornerRadius", [21], (n) => n.type !== "SECTION" && n.type !== "VECTOR");
number("topLeftRadius", [17], (n) => n.type !== "SECTION" && n.type !== "VECTOR");
number("strokeWeight", [7], (n) => n.type !== "TEXT" && n.type !== "SECTION" && n.strokes.length > 0);
number("opacity", [0.33]);
const word = (field: string, own: string[], when: (n: Any) => boolean) => {
  HANDS[field] = (n, random) => {
    if (n[field] === undefined || !when(n)) return;
    const other = own.filter((v) => v !== n[field]);
    n[field] = other[Math.floor(random() * other.length)];
    return () => n[field];
  };
};
word("layoutMode", ["HORIZONTAL", "VERTICAL"], (n) => isRow(n) && n.type !== "INSTANCE");
word("counterAxisAlignItems", ["MIN", "CENTER", "MAX"], isRow);
word("primaryAxisAlignItems", ["MIN", "CENTER", "MAX"], isRow);
word("textAlignHorizontal", ["LEFT", "CENTER", "RIGHT"], (n) => n.type === "TEXT");
word("layoutPositioning", ["ABSOLUTE"], (n) => inRow(n) && n.type !== "SLOT");
Object.assign(HANDS, {
  visible: (n: Any) => (n.type === "SECTION" || n.type === "COMPONENT_SET" ? undefined : ((n.visible = !n.visible), () => n.visible)),
  fills: (n: Any) => (n.fills !== undefined ? ((n.fills = [RED]), () => paints(n.fills)) : undefined),
  "one more fill": (n: Any) => (n.fills !== undefined && n.type !== "SECTION" ? ((n.fills = [...n.fills, RED]), () => paints(n.fills)) : undefined),
  strokes: (n: Any) => (n.strokes !== undefined && n.type !== "SECTION" ? ((n.strokes = [RED]), () => paints(n.strokes)) : undefined),
  effects: (n: Any) => (n.effects !== undefined && n.type !== "SECTION" && n.type !== "VECTOR" ? ((n.effects = [{ type: "LAYER_BLUR", blurType: "NORMAL", radius: 4, visible: true }]), () => n.effects) : undefined),
  size: (n: Any) => {
    // A ground fits its part, and a ring goes round it, whatever size they were given.
    if (["SECTION", "COMPONENT_SET", "SLOT", "VECTOR", "GROUP", "INSTANCE"].includes(n.type) || /\/(ground\/\w+|ring|drawing\/\d+)$/.test(keyOf(n))) return;
    n.resize(n.width + 9, n.height + 5);
    return () => [n.layoutSizingHorizontal, n.layoutSizingHorizontal === "FIXED" && n.type !== "TEXT" ? Math.round(n.width) : null];
  },
  place: (n: Any) => {
    if (n.layoutPositioning !== "ABSOLUTE") return;
    n.x += 6;
    return () => true;
  },
  "words' size": (n: Any) => (n.type === "TEXT" ? ((n.fontSize = 33), () => n.fontSize) : undefined),
  "words' case": (n: Any) => (n.type === "TEXT" && n.textCase !== "UPPER" ? ((n.textCase = "UPPER"), () => n.textCase) : undefined),
  // Figma keeps that of words from a property with the property, for every look at once.
  underline: (n: Any) => (n.type === "TEXT" && !n.componentPropertyReferences?.characters && n.textDecoration !== "UNDERLINE" ? ((n.textDecoration = "UNDERLINE"), () => n.textDecoration) : undefined),
  "a token of their own": (n: Any, random: () => number, { groups }: File) => {
    if (n.opacity === undefined || n.type === "SECTION" || n.type === "COMPONENT_SET") return;
    const field = isRow(n) && random() < 0.7 ? "itemSpacing" : "opacity";
    const v = ownToken(groups, random, "FLOAT", field === "opacity" ? "see" : "space", n);
    const [mode] = Object.keys(v.valuesByMode);
    // One that the code may have too, or come to have.
    v.setValueForMode(mode, (field === "opacity" ? [50, 33] : [4, 8, 11])[Math.floor(random() * (field === "opacity" ? 2 : 3))]);
    n.setBoundVariable(field, v);
    return () => n[field];
  },
  "a colour of their own": (n: Any, random: () => number, { groups }: File) => {
    if (n.fills === undefined || n.type === "SECTION") return;
    const v = ownToken(groups, random, "COLOR", "color", n);
    const [mode] = Object.keys(v.valuesByMode);
    v.setValueForMode(mode, [{ r: 0, g: 0, b: 0, a: 1 }, { r: 0.7, g: 0.1, b: 0.3, a: 1 }][Math.floor(random() * 2)]);
    n.fills = [figma.variables.setBoundVariableForPaint({ type: "SOLID", color: { r: 0, g: 0, b: 0 } }, "color", v)];
    return () => n.fills.map((p: Any) => p.color);
  },
  "a text style of their own": (n: Any, random: () => number) => {
    if (n.type !== "TEXT" || n.componentPropertyReferences?.characters) return;
    const s: Any = figma.createTextStyle();
    Object.assign(s, { name: ["Title", "title", "Mine"][Math.floor(random() * 3)], fontName: { family: "Inter", style: "Bold" }, fontSize: [12, 27][Math.floor(random() * 2)] });
    void n.setTextStyleIdAsync(s.id);
    return () => [n.fontSize, n.fontName.style];
  },
  "a look of their own": (n: Any, random: () => number) => {
    if (n.type !== "COMPONENT" || n.parent?.type !== "COMPONENT_SET") return;
    const mine = n.double();
    // One that the code may have too, or come to have, or that is of no theme.
    const name = n.name.replace(/(State=|Theme=(?!.*State=))[^,]+/, `$1${["Focus", "hover", "Mine"][Math.floor(random() * 3)]}`);
    mine.name = n.parent.children.some((l: Any) => l !== mine && l.name === name) ? `${name} ${n.parent.children.length}` : name;
    mine.opacity = 0.33;
    return () => [mine.removed, mine.opacity];
  },
  "a copy's words": (n: Any) => {
    const [property] = Object.entries((n.type === "INSTANCE" && n.componentProperties) || {}).filter(([, p]: Any) => p.type === "TEXT");
    if (!property) return;
    n.setProperties({ [property[0]]: "Mine" });
    return () => Object.entries(n.componentProperties).filter(([, p]: Any) => p.type === "TEXT" && p.value === "Mine").length;
  },
  delete: (n: Any) => {
    if (n.type === "SECTION" || n.parent?.type === "COMPONENT_SET" && n.parent.children.length === 1) return;
    n.remove();
    return () => n.removed;
  },
  "another order": (n: Any) => {
    // The rows of a list of tokens are put as the code has them.
    if (n.parent?.name && keyOf(n).startsWith("foundations/row/") && !keyOf(n).split("/").slice(3).length) return;
    if (!inRow(n) || n.parent.children.length < 2 || n.parent.children[0] === n) return;
    const { parent } = n;
    parent.insertChild(0, n);
    return () => parent.removed || n.removed || parent.children.indexOf(n) === 0;
  },
});

/** A variable that someone makes, in any of the file's collections or one of their own, under a name that the code may have by then. */
function ownToken(groups: Any[], random: () => number, type: "FLOAT" | "COLOR", first: string, n: Any): Any {
  const group = [...groups, null][Math.floor(random() * (groups.length + 1))] ?? figma.variables.createVariableCollection("Mine");
  const name = [`${first}/1`, `${first[0].toUpperCase()}${first.slice(1)} 2`, "mine"][Math.floor(random() * 3)];
  try {
    return figma.variables.createVariable(name, group, type);
  } catch {
    // Someone has one of that name there.
    return figma.variables.createVariable(`${name} of ${n.id.replace(/\W/g, " ")}`, group, type);
  }
}

/** What there is to change: the layers of ours, the tokens' variables with their collections, and the text styles. */
export interface File { things: Any[]; tokens: Any[]; styles: Any[]; groups: Any[] }

/** Changes `times` things of a file, each in one way: any of them, or `only` that. */
export function byHand(seed: number, times: number, file: File, only?: string): Done[] {
  const { things, tokens, styles } = file;
  let state = Math.imul(seed + 7, 2654435761);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const any = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  /** What a token comes to: one that the code ties to another of that value shows the same. */
  const comesTo = (v: Any): unknown => {
    const [now] = Object.values(v.valuesByMode) as Any[];
    return now?.type === "VARIABLE_ALIAS" ? comesTo(tokens.find((t) => t.id === now.id)) : now;
  };
  const done: Done[] = [];
  const note = (thing: Any, key: string, did: string, read: () => unknown) => done.push({ thing, key, did, reads: () => (thing.removed ? "gone" : JSON.stringify(read())) });
  while (done.length < times) {
    const kind = only ? 1 : random();
    if (kind < 0.12 && tokens.length) {
      const v = any(tokens);
      const key = keyOf(v);
      if (done.some((d) => d.thing === v)) continue;
      const [mode] = Object.keys(v.valuesByMode);
      if (random() < 0.2) {
        v.remove();
        note(v, key, "delete the token", () => true);
        continue;
      }
      if (v.resolvedType === "STRING") continue;
      v.setValueForMode(mode, v.resolvedType === "COLOR" ? { r: 0.2, g: 0.9, b: 0.1, a: 1 } : v.valuesByMode[mode] === 700 ? 400 : 700);
      note(v, key, "the token's value", () => comesTo(v));
    } else if (kind < 0.2 && styles.length) {
      const s = any(styles);
      if (done.some((d) => d.thing === s)) continue;
      const key = keyOf(s);
      if (random() < 0.2) {
        s.remove();
        note(s, key, "delete the style", () => true);
      } else {
        s.fontSize = 41;
        note(s, key, "the style's size", () => s.fontSize);
      }
    } else {
      const n = any(things);
      if (n.removed || done.some((d) => d.thing === n)) continue;
      const key = keyOf(n);
      const did = only ?? any(Object.keys(HANDS));
      const read = HANDS[did](n, random, file);
      if (read) note(n, key, did, read);
    }
  }
  return done;
}
