// A part map says what a browser can't show: which looks a part has, which words and slots it takes, and which layers
// are copies of which other part. The skill proposes it and a person confirms it. It never holds a size or a colour:
// those are measured, so a part in Figma can't be a drawing by hand.
import { ATTRIBUTE, MARKED, otherFont, otherWeight } from "./browser.mjs";
import { allOf, circles, heldIn, lookName, wrongKey, wrongSlots, coloursOf } from "./kit-format.mjs";
import { measure } from "./measure.mjs";
import { around, hidesNothing, inOrder, marked, placeOf, sizesOf } from "./places.mjs";
import { alike, tiesOf } from "./ties.mjs";
import { leftOut, putWords, showsIn, wordsOf } from "./words.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {import("./kit-format.mjs").Look} Look */
/** @typedef {import("./kit-format.mjs").Layer} Layer */
/** @typedef {import("./kit-format.mjs").Prop} Prop */
/** @typedef {import("./kit-format.mjs").Variable} Variable */
/** @typedef {import("./kit-format.mjs").TextStyle} TextStyle */
/** @typedef {import("./kit-format.mjs").TextField} TextField */
/**
 * A layer of a part. `at` finds its element inside the part's own ("" or nothing is the part itself, or for a copy the
 * element its own part is found by); a text layer is that element's own words. `place` puts right what is measured. `style` names its text style, one
 * for each size when the part has sizes. `look` picks a copy's look from the part's. `wide` is a part
 * that fills its place, and may say how many pixels wide it is drawn (`false`: one that doesn't, though its example makes it wider), `fill` a layer that fills what is left of its row, where measuring doesn't find it. `slots` is what a copy holds in its part's
 * slots. `bare` is a box of the map's own, for things that stand together without an element round them: it has the
 * direction and the gap that these have. A slot with no `at` has no element of its own; what it holds stands in the row
 * the slot is in, so it has that row's direction, alignment and gap.
 * @typedef {{
 *   name: string, kind: Layer["kind"], at?: string, place?: "row" | "centred", prop?: string, style?: string | ((look: Look) => string), of?: string,
 *   look?: (look: Look) => Look, set?: Record<string, string>, slots?: Record<string, MapLayer[]>,
 *   wide?: boolean | number, fill?: boolean, bare?: boolean, sometimes?: boolean, layers?: MapLayer[],
 * }} MapLayer `sometimes`: only some looks have its element
 */
/** A layer of a map, and what it came to in a look: `absent` where that look's story doesn't have it, until it is lent what it is in another. @typedef {{ of: MapLayer, made: Layer, absent?: boolean }} Drawn */
/**
 * What a layer with no element of its own takes from the box round it. `gives`: that has a width to give; `order`: what stands there, in the order
 * of the page, and `to` what those of the layer's are called there (see `marked`); `inset`: the room beside some of them; `of`: how much of
 * the width that is shared the layer takes.
 * @typedef {{ gives?: boolean, order?: string[][], inset?: Record<string, Record<string, number>>, to?: string, of?: number }} Round
 */
/**
 * A layer that another holds, and how it stands there. `gone`: only some looks have it, and this one doesn't; `lost`: a copy that can't be told from
 * others; `words`: its box's own words; and for one with no element of its own `held`, what it holds, and `m`, how that stands in it.
 * @typedef {{
 *   l: MapLayer, gone?: boolean, lost?: import("./places.mjs").Copied & { like: number }, words?: boolean, held?: Found[], m?: import("./measure.mjs").Measured,
 * } & Awaited<ReturnType<typeof placeOf>>} Found
 */
/** What a story is given, by the names its controls have. @typedef {Record<string, string | number | boolean | null | undefined>} Args */
/**
 * @typedef {{
 *   key: string, name: string, level: import("./kit-format.mjs").Component["level"], about: string,
 *   looks: Record<string, string[]>, story: string | ((look: Look) => string), root: string | ((look: Look) => string),
 *   args?: Args | ((look: Look) => Args), states?: Record<string, string[]>, same?: Look[], props: Prop[], tree: MapLayer,
 * }} PartMap `args`: what each look gives its story, where one story shows them all; `states`: what is forced for a look, CSS's own
 *   states by their names and a script's by the attribute it marks them with; `same`: the looks that are as another on purpose
 */

/** What a part's map says, and which of it can be left out. */
export const PART = ["key", "name", "level", "about", "looks", "story", "root", "props", "tree", "args", "states", "same"];
const MAY = ["key", "args", "states", "same"];
export const LAYER = ["name", "kind", "at", "place", "prop", "style", "of", "look", "set", "slots", "wide", "fill", "bare", "sometimes", "layers"];
const LEVELS = ["Atoms", "Molecules", "Organisms"];
const KINDS = ["frame", "text", "shape", "copy", "slot"];
/** What Chromium can be told to show an element in. It says nothing of any other, and shows the element as it is. */
const STATES = "hover active focus focus-visible focus-within target enabled disabled checked indeterminate valid invalid user-valid user-invalid required optional read-only read-write in-range out-of-range placeholder-shown autofill open".split(" ");
/** Names in a sentence: "a", "b" or "c". @param {string[]} names @param {"and" | "or"} last */
export const inWords = (names, last) => names.map((n) => `"${n}"`).join(", ").replace(/, (?="[^"]*"$)/, ` ${last} `);
const whose = (/** @type {string} */ name) => `${name}'${name.endsWith("s") ? "" : "s"}`;
/** A size or a colour, however it is written. */
const DRAWN = (/** @type {unknown} */ v) => typeof v === "number" || (typeof v === "string" && /^#[\da-f]{3,8}$|^(rgb|hsl)a?\(|^-?[\d.]+(px|r?em|%|ch|lh)?$/i.test(v.trim()));

/** What isn't in the shape a map is read in. @param {PartMap} m @returns {string[]} */
function misshapen(m) {
  /** @type {string[]} */
  const problems = [];
  for (const [k, v] of Object.entries(m.looks)) if (!Array.isArray(v)) problems.push(`${whose(m.name)} look ${k} has to be a list, such as ["${v}"].`);
  if (!Array.isArray(m.props)) problems.push(`${whose(m.name)} "props" has to be a list, such as [{ name: "Label", kind: "TEXT", default: "Save" }].`);
  const walk = (/** @type {MapLayer} */ l, /** @type {string} */ holder) => {
    if (!l.name) problems.push(`${m.name}: a layer in ${holder} has no name.`);
    for (const [k, v] of Object.entries({ layers: l.layers, ...l.slots })) {
      if (Array.isArray(v)) v.forEach((c) => walk(c, l.name));
      else if (v !== undefined) problems.push(`${m.name}: ${whose(l.name ?? "a layer")} "${k}" has to be a list of layers.`);
    }
  };
  walk(m.tree, m.name);
  return problems;
}

/** A look as a map writes it, without its theme. @param {Look} look */
export const inCode = (look) => {
  const says = Object.entries(look).filter(([p]) => p !== "Theme").map(([p, v]) => `${/^[a-z_$][\w$]*$/i.test(p) ? p : JSON.stringify(p)}: ${JSON.stringify(v)}`);
  return says.length ? `{ ${says.join(", ")} }` : "{}";
};
/** What is wrong with the looks that are the same as another on purpose. @param {PartMap} m @returns {string[]} */
function wrongSame({ name, looks, same = [] }) {
  const own = Object.entries(looks).filter(([p]) => p !== "Theme");
  const such = inCode(Object.fromEntries(own.map(([p, [first]]) => [p, first])));
  if (!Array.isArray(same) || same.some((s) => typeof s !== "object" || !s)) return [`${whose(name)} "same" has to be a list of looks, such as [${such}].`];
  return same.filter((s) => Object.keys(s).length !== own.length || own.some(([p, values]) => !values.includes(s[p]))).map((s) => `${whose(name)} "same" has a look that isn't one of its: ${JSON.stringify(s)}. Each is every property but Theme, such as ${such}.`);
}

/** What is wrong with what a map gives its stories. @param {PartMap} m @returns {string[]} */
function wrongArgs(m) {
  /** @type {Map<string, string>} */
  const found = new Map();
  for (const look of looksOf(m)) {
    /** @type {unknown} */
    let args;
    try {
      args = forLook(m.args, look);
    } catch {
      return []; // It can't be worked out for this look, which is said by itself.
    }
    if (args === undefined) continue;
    if (typeof args !== "object" || !args || Array.isArray(args)) return [`${whose(m.name)} "args" has to be what its story is given, such as { size: "small" }, or a function that says so for each look.`];
    for (const [name, v] of Object.entries(args)) {
      if (v === undefined || v === null || ["number", "boolean", "string"].includes(typeof v)) continue;
      found.set(name, `${whose(m.name)} "args" has ${name}: ${typeof v === "function" ? "a function" : JSON.stringify(v)}. A map can give a story words, numbers, true, false and null: leave it out, or give that look a story of its own.`);
    }
  }
  return [...found.values()];
}

/** What is wrong with the part maps: none when they can be used. @param {readonly PartMap[]} maps @param {readonly string[]} [themes] the project's @returns {string[]} */
export function checkMaps(maps, themes = ["Light", "Dark"]) {
  /** @type {string[]} */
  const problems = [];
  /** What a map works out by the look has to work for each. @param {PartMap} m @param {string} what @param {unknown} v */
  const works = (m, what, v) => {
    if (typeof v !== "function") return;
    for (const look of looksOf(m)) {
      try {
        v(look);
      } catch (e) {
        return void problems.push(`${what} can't be worked out for ${lookName(look)}: ${/** @type {Error} */ (e).message}`);
      }
    }
  };
  const whole = maps.filter((m) => {
    const missing = PART.filter((n) => !MAY.includes(n) && /** @type {Record<string, unknown>} */ (m)[n] === undefined);
    const wrong = missing.length ? [`${whose(m.name ?? m.key ?? "A part")} map has no ${inWords(missing, "or")}.`] : misshapen(m);
    problems.push(...wrong);
    return !wrong.length;
  });
  for (const key of new Set(whole.map((m) => m.key))) {
    const same = whole.filter((m) => key && m.key === key);
    if (same.length > 1) problems.push(`${same.map((m) => m.name).join(" and ")} have one key, "${key}". Give each its own: Figma's part is found by it.`);
  }
  for (const m of whole) {
    problems.push(...wrongKey(m));
    for (const k of Object.keys(m)) if (!PART.includes(k)) problems.push(`${whose(m.name)} map has "${k}", which isn't part of one: it can have ${inWords(PART, "and")}.`);
    if (!LEVELS.includes(m.level)) problems.push(`${whose(m.name)} level is "${m.level}". It can be ${inWords(LEVELS, "or")}.`);
    for (const s of Object.keys(m.states ?? {})) if (!Object.values(m.looks).flat().includes(s)) problems.push(`${m.name} has the state "${s}", and no look called that for it to show in.`);
    for (const [look, states] of Object.entries(m.states ?? {})) {
      for (const s of [states].flat()) if (!STATES.includes(s) && !ATTRIBUTE.test(s)) problems.push(`${m.name}'s ${look} has the state "${s}", which a browser can't be told to show. ${STATES.includes(s.replace(/^:+/, "")) ? `Write "${s.replace(/^:+/, "")}".` : `It can be ${inWords(STATES, "or")}, or an attribute as its CSS has it, such as "[data-hovered]".`}`);
    }
    for (const v of Object.entries(m.looks).flat(2)) if (/[,=]/.test(v)) problems.push(`${whose(m.name)} look "${v}" has a comma or an equals sign in it. Figma parts the looks in a variant's name with those: write it without.`);
    problems.push(...wrongSame(m));
    works(m, `${whose(m.name)} story`, m.story);
    works(m, `${whose(m.name)} root`, m.root);
    works(m, `${whose(m.name)} args`, m.args);
    problems.push(...wrongArgs(m));
    if (String(m.looks.Theme) !== String(themes)) problems.push(`${m.name} needs Theme: ["${themes.join('", "')}"]. ${themes.length > 1 ? "Without modes, each part has a light and a dark look." : 'The settings have no "dark", so each part has a light look alone.'}`);
    /** The properties a layer names. @type {Set<string>} */
    const reached = new Set();
    for (const [n, p] of m.props.entries()) {
      if (!["TEXT", "SLOT"].includes(p.kind)) problems.push(`${m.name}'s ${p.name} is of kind "${p.kind}". A property is "TEXT" or "SLOT".`);
      else if (p.kind === "TEXT" && !p.default) problems.push(`${m.name}'s ${p.name} needs words to start with (default).`);
      if (m.props.findIndex((q) => q.name === p.name) < n) problems.push(`${m.name} has two properties called "${p.name}". Give each its own name.`);
      if (p.name in m.looks) problems.push(`${m.name} has a property and a look called "${p.name}". Give each its own name.`);
      if (p.offers !== undefined && !Array.isArray(p.offers)) problems.push(`${whose(m.name)} ${p.name} has "offers" that isn't a list of parts' keys, such as ["${p.offers}"].`);
      const none = Array.isArray(p.offers) ? p.offers.filter((key) => !maps.some((o) => o.key === key)) : [];
      if (none.length) problems.push(`${whose(m.name)} ${p.name} offers ${inWords(none, "and")}, which ${none.length > 1 ? "have" : "has"} no map. Take ${none.length > 1 ? "them" : "it"} out of "offers", or give ${none.length > 1 ? "them" : "it"} one.`);
    }
    const walk = (/** @type {MapLayer} */ l) => {
      const prop = m.props.find((p) => p.name === l.prop);
      if (l.prop) reached.add(l.prop);
      if (!KINDS.includes(l.kind)) problems.push(`${m.name}: ${l.name} ${l.kind ? `is of kind "${l.kind}"` : "has no kind"}. A layer is ${inWords(KINDS, "or")}.`);
      if (prop && ((l.kind === "slot" && prop.kind === "TEXT") || (l.kind === "text" && prop.kind === "SLOT"))) problems.push(`${m.name}: ${l.name} is ${l.kind === "slot" ? "a slot" : "words"}, and its property ${prop.name} is ${prop.kind === "TEXT" ? "words" : "a slot"}.`);
      if (l.look && typeof l.look !== "function") problems.push(`${m.name}: ${whose(l.name)} look has to be worked out from the part's: ({ Theme }) => ({ Theme, … }).`);
      for (const [k, v] of Object.entries(l)) {
        if (!["set", "at", "wide"].includes(k) && DRAWN(v)) problems.push(`${m.name}: ${l.name} has ${k}. A map says what a part is made of; how it looks is measured.`);
        else if (!LAYER.includes(k)) problems.push(`${m.name}: ${l.name} has "${k}", which isn't part of a layer: it can have ${inWords(LAYER, "and")}.`);
      }
      works(m, `${m.name}: ${whose(l.name)} style`, l.style);
      works(m, `${m.name}: ${whose(l.name)} look`, l.look);
      if (l.kind === "copy" && !maps.some((p) => p.key === l.of)) problems.push(`${m.name}: ${l.name} is a copy of ${l.of}, which has no map.`);
      if (l.place && !["row", "centred"].includes(l.place)) problems.push(`${m.name}: ${l.name} has the place "${l.place}". A map can only say "row" or "centred"; any other place is measured.`);
      if (l.wide !== undefined && typeof l.wide !== "boolean" && !(typeof l.wide === "number" && l.wide > 0)) problems.push(`${m.name}: "wide" is ${JSON.stringify(l.wide)}. It has to be true, false, or how many pixels wide the part is drawn, such as 320.`);
      else if (typeof l.wide === "number" && l !== m.tree) problems.push(`${m.name}: ${l.name} has a width of its own (wide: ${l.wide}), and only the part itself can. What it holds is measured in that.`);
      if (l.bare && l.at) problems.push(`${m.name}: ${l.name} is a box of the map's own (bare), and names an element (at). Leave one of them out.`);
      if (l.bare && l.kind !== "frame") problems.push(`${m.name}: ${l.name} is a ${l.kind}, and a box of the map's own (bare) can only be a frame.`);
      if (l.bare && l.layers && l.layers.length > 1) {
        for (const c of l.layers) if (!c.at && c.kind !== "copy" && !c.bare) problems.push(`${m.name}: ${c.name} is beside others in ${l.name}, a box of the map's own (bare), and has no element to find it by. Name it: at.`);
      }
      if (l.sometimes && l === m.tree) problems.push(`${m.name}: ${l.name} has "sometimes", and is the part itself, which every look has.`);
      else if (l.sometimes && l.at === undefined && l.kind !== "copy") problems.push(`${m.name}: ${l.name} has "sometimes", and no element of its own to look for. Name it: at.`);
      if (l.kind === "text" && !l.style) problems.push(`${m.name}: ${l.name} is text and names no text style. Give it one, such as "Body".`);
      heldIn(l).forEach(walk);
    };
    if (["text", "copy", "slot"].includes(m.tree.kind)) problems.push(`${m.name} is only ${{ text: "words", copy: "a copy", slot: "a slot" }[/** @type {"text"} */ (m.tree.kind)]} (kind "${m.tree.kind}"). Make it a "frame" with that as its layer.`);
    walk(m.tree);
    problems.push(...wrongSlots(m.name, m.tree));
    for (const p of m.props) if (["TEXT", "SLOT"].includes(p.kind) && !reached.has(p.name)) problems.push(`${m.name}'s ${p.name} reaches no layer: name it as the "prop" of one.`);
  }
  // Only when each copy has a part to be of: a circle is one of those.
  return problems.length ? problems : circles(maps.map((m) => ({ name: m.name, key: m.key, variants: [{ tree: m.tree }] })));
}

/** A part's looks, each a variant: every value of the first with every value of the next. @param {Pick<PartMap, "looks">} map @returns {Look[]} */
export const looksOf = (map) =>
  Object.entries(map.looks).reduce((all, [k, values]) => all.flatMap((l) => values.map((v) => ({ ...l, [k]: v }))), /** @type {Look[]} */ ([{}]));

/** A look with its names in the order of its part's: Figma's variant is found by them. @param {Look} look @param {Pick<PartMap, "looks"> | undefined} of @returns {Look} */
export const asPartHas = (look, of) => Object.fromEntries([...new Set([...Object.keys(of?.looks ?? {}), ...Object.keys(look)])].filter((k) => k in look).map((k) => [k, look[k]]));

/** @template T @param {T | ((look: Look) => T)} v @param {Look} look @returns {T} */
export const forLook = (v, look) => (typeof v === "function" ? /** @type {(look: Look) => T} */ (v)(look) : v);

/** A layer's element, from its part's. @param {string | undefined} at */
const within = (at) => (at ? `${MARKED} ${at}` : MARKED);

/** What shows in an element. @typedef {import("./words.mjs").Shown} Shown */
/** A copy, and how it is drawn where it is; `at`: its element, from its part's root; `shows`: what is in it there, but for what the map says its slots hold. @typedef {{ made: Layer, at?: string, m: import("./measure.mjs").Measured, size: { width: number, height: number }, fill: boolean, shows?: Shown[] }} Copy */

/**
 * What a copy shows otherwise than it will in Figma, and what to write in its map, or nothing.
 * @param {Layer} made @param {Shown[]} here @param {Shown[]} own what its part shows in its own example @param {import("./kit-format.mjs").Component} part @param {string} [at] its element, from the root of the part it is in
 */
function heldElse({ set = {}, slots = {} }, here, own, part, at) {
  const said = new Set();
  const there = own.flatMap((it) => {
    const { prop, drawing } = it;
    // A drawing beside words, in one element, isn't theirs.
    if (!prop || !(prop in slots || (prop in set && !drawing))) return [it];
    // What a property says takes the place of all that was by it, once.
    return prop in slots || said.has(prop) ? [] : (said.add(prop), [{ words: set[prop], prop }]);
  });
  const words = (/** @type {Shown[]} */ all) => all.flatMap((it) => it.words ?? []).join(" ").replace(/\s+/g, " ").trim();
  const drawings = (/** @type {Shown[]} */ all) => all.flatMap((it) => it.drawing ?? []);
  const [says, will] = [words(here), words(there)];
  const [shows, draws] = [drawings(here), drawings(there)];
  const alike = (/** @type {string} */ w) => w.replace(/\s/g, "").toLowerCase();
  const short = (/** @type {string} */ w) => (w ? JSON.stringify(w.length > 40 ? `${w.slice(0, 40)}…` : w) : "nothing");
  const otherWords = alike(says) !== alike(will);
  const otherDrawing = shows.join() !== draws.join();
  if (!otherWords && !otherDrawing) return "";
  const texts = part.props.filter((p) => p.kind === "TEXT").map((p) => p.name);
  const open = part.props.filter((p) => p.kind === "SLOT" && (!slots[p.name] || (otherDrawing && shows.length > draws.length && !slots[p.name].length))).map((p) => p.name);
  const inside = shows.length < draws.length ? "[]" : `[{ name: "icon", kind: "shape", at: ${JSON.stringify(`${at ? `${at} ` : ""}svg`)} }]`;
  const count = `${shows.length} drawing${shows.length === 1 ? "" : "s"}, there ${draws.length || "none"}`;
  const say = [
    ...(otherWords && texts.length === 1 ? [`set: { ${texts[0]}: ${JSON.stringify(says)} }`] : otherWords && texts.length ? [`set: { ${texts.map((t) => `${t}: "…"`).join(", ")} }`] : []),
    ...(open.length && (otherDrawing || !texts.length) ? [`slots: { ${open.map((s) => `${s}: ${otherDrawing ? inside : "[…]"}`).join(", ")} }`] : []),
  ];
  return [
    ...(otherWords ? [`It says ${short(says)} here, and will say ${short(will)} in Figma.`] : []),
    ...(otherDrawing ? [shows.length === draws.length ? "It shows another drawing here than it will in Figma." : `It shows ${shows.length < draws.length ? "less" : "more"} here than it will in Figma: ${count}.`] : []),
    say.length ? `Say in its map what it holds: ${say.join(", ")}.` : `Give ${part.name} a look for it, or a property.`,
  ].join(" ");
}

/**
 * Says of each copy what is otherwise than in its part's own example, since Figma draws it as there.
 * @param {readonly Copy[]} copies @param {readonly import("./kit-format.mjs").Component[]} components
 * @param {ReadonlyMap<string, Shown[]>} [shows] what each part shows in its own example, by its key and its look
 * @param {ReadonlySet<string>} [partly] the keys of the parts that have only some of their looks among those components
 */
export function besideTheirs(copies, components, shows = new Map(), partly = new Set()) {
  const px = (/** @type {{ width: number, height: number }} */ { width, height }) => `${Math.round(width)} by ${Math.round(height)}`;
  const turned = (/** @type {string} */ notes) => notes.includes("(transform)");
  for (const { made, at, m, size, fill, shows: held } of copies) {
    const part = components.find((c) => c.key === made.of);
    const own = part?.variants.find((v) => lookName(v.look) === lookName(/** @type {Look} */ (made.look)));
    if (!part || !own) continue;
    const its = shows.get(`${part.key}/${lookName(own.look)}`);
    const inIt = held && its ? heldElse(made, held, its, part, at) : "";
    /** What is otherwise here than in a look of its part. @param {import("./kit-format.mjs").Variant} v */
    const differs = (v) => {
      const off = (/** @type {"width" | "height"} */ way) => Math.abs(size[way] - v.size[way]) > 1;
      const [here, there] = [coloursOf(m), coloursOf(v.tree)];
      const other = here.length !== there.length || here.some((c, i) => !alike(c.value, there[i].value));
      return [
        // How wide it is follows from what it holds.
        ...((off("width") && !fill && !made.set && !made.slots && !inIt) || off("height") ? [`its size (${px(size)}, there ${px(v.size)})`] : []),
        ...(other || (m.painted && m.path !== v.tree.path) ? ["its colours"] : []),
        ...((m.fields.opacity?.value ?? 1) !== (v.tree.fields.opacity?.value ?? 1) ? ["how much of it shows"] : []),
        ...(turned(m.notes.join()) !== turned(v.tree.note ?? "") ? ["its turn"] : []),
      ];
    };
    const by = differs(own);
    // The map may name the wrong one of its looks.
    const like = by.length ? part.variants.find((v) => v.look.Theme === own.look.Theme && !differs(v).length) : undefined;
    const which = Object.entries(like?.look ?? {}).filter(([p, value]) => own.look[p] !== value).map(([p, value]) => `${p}=${value}`).join(", ");
    const what = which ? `It looks like ${which}: name that look in its map.` : `Give ${part.name} a look for it${partly.has(part.key) ? ", unless it has one: then name that in its map" : ""}.`;
    const as = by.length ? `It isn't here as in its own example, by ${by.join(" and ")}, and is drawn as there. ${what}` : "";
    if (inIt || as) made.note = [made.note, inIt, as].filter(Boolean).join(" ");
  }
}

/** The keyboard's ring, as every part calls it. */
const FOCUS = "focus-ring";

/** What a text style holds, as a person calls it. */
const TYPE = { fontFamily: "font", fontSize: "size", fontWeight: "weight", lineHeight: "line height", letterSpacing: "space between letters", textCase: "capitals", textDecoration: "underline", textDecorationThickness: "underline's thickness", textDecorationOffset: "underline's distance" };

/** Takes a text style among those there are: it is the same wherever it is used. @param {Map<string, TextStyle>} styles @param {TextStyle} style @param {string} layer the name of the one that has it here */
export function takeStyle(styles, style, layer) {
  const known = styles.get(style.key);
  const of = (/** @type {TextStyle} */ s, /** @type {string} */ f) => /** @type {Record<string, import("./kit-format.mjs").Value<string | number> | undefined>} */ (s.fields)[f];
  const said = (/** @type {string | number | undefined} */ v) => (v === undefined ? "none" : v === "AUTO" ? "the font's own" : /^[A-Z_]+$/.test(String(v)) ? String(v).toLowerCase() : v);
  const off = Object.entries(TYPE).flatMap(([f, name]) => {
    const [here, there] = [of(style, f), of(known ?? style, f)];
    if (here?.value !== there?.value) return [`${name} (${said(here?.value)} here, ${said(there?.value)} there)`];
    return here?.tie === there?.tie ? [] : [`${name} (${said(here?.value)} in both, but not from the same token)`];
  });
  if (off.length) throw new Error(`${layer} has the text style ${style.name}, but not its ${[off.slice(0, -1).join(", "), off.at(-1)].filter(Boolean).join(" and ")}. Give it a style of its own.`);
  styles.set(style.key, style);
}

/** A layer and all it holds, but for those that aren't there. @param {MapLayer} l @param {ReadonlySet<MapLayer>} [absent] @returns {MapLayer[]} */
const flat = (l, absent) => (absent?.has(l) ? [] : [l, ...(l.layers ?? []).flatMap((c) => flat(c, absent))]);

/**
 * The layers whose elements an example doesn't have, each in a sentence, and those that only some looks have (`absent`).
 * @param {Page} page @param {string} root @param {MapLayer} tree @returns {Promise<{ lost: string[], absent: Set<MapLayer> }>}
 */
export async function lostIn(page, root, tree) {
  const named = allOf(tree).filter((l) => l.at);
  const is = await page.evaluate(
    (all) =>
      all.map((find) => {
        try {
          return document.querySelector(find) ? "there" : "gone";
        } catch {
          return "no selector";
        }
      }),
    named.map((l) => within(l.at)),
  );
  /** @type {Set<MapLayer>} */
  const absent = new Set();
  /** @param {MapLayer} l @returns {string[]} */
  const walk = (l) => {
    const how = is[named.indexOf(l)];
    if (how === "gone" && l.sometimes) return absent.add(l), [];
    const says = how === "gone" ? [`${l.name} isn't in its story: there is no ${root} ${l.at}.`] : how === "no selector" ? [`${l.name} can't be looked for: ${root} ${l.at} isn't a selector.`] : [];
    return [...says, ...heldIn(l).flatMap(walk)];
  };
  return { lost: walk(tree), absent };
}

/**
 * Gives the layers a look's story doesn't have what they are in the look nearest to it that has them, hidden: every look
 * of a part has the same layers, so what someone puts in one in Figma stays when they choose another look.
 * @param {PartMap} map @param {{ look: Look, layers: Drawn[] }[]} looks all of the part's
 * @returns {string[]} those that no look of a theme has, each in a sentence
 */
export function lend(map, looks) {
  /** @type {Set<string>} */
  const nowhere = new Set();
  // What is in another first: it is lent with what holds it.
  for (const l of allOf(map.tree).reverse()) {
    for (const { look, layers } of looks) {
      for (const { made } of layers.filter((d) => d.absent && d.of === l)) {
        const alike = (/** @type {Look} */ other) => Object.keys(look).filter((p) => look[p] === other[p]).length;
        const [near] = looks.flatMap((o) => (o.look.Theme === look.Theme ? o.layers.filter((d) => d.of === l && !d.absent).map((d) => ({ from: d.made, is: alike(o.look) })) : [])).sort((a, b) => b.is - a.is);
        if (near) Object.assign(made, silent(structuredClone(near.from)), { hidden: true });
        else nowhere.add(`${l.name} isn't in the story of any of its ${look.Theme.toLowerCase()} looks${l.at ? `: there is no ${forLook(map.root, look)} ${l.at}` : ""}. Check "at" in its map.`);
      }
    }
  }
  return [...nowhere];
}
/** A layer without what is said of it and of what it holds. @param {Layer} l @returns {Layer} */
const silent = (l) => {
  for (const inner of allOf(l)) delete (/** @type {Layer} */ (inner).note);
  return l;
};

/**
 * What the page is drawn on where the part stands, and at its root; and the element between that sets it anew, if one does.
 * @param {Page} page @param {string[]} names the tokens of its paper and its ink
 */
export const groundOf = (page, names) =>
  page.locator(MARKED).evaluate((el, names) => {
    const at = (/** @type {Element} */ e) => names.map((n) => getComputedStyle(e).getPropertyValue(n).trim()).join();
    const root = document.documentElement;
    let by;
    for (let e = el.parentElement; e && e !== root && !by; e = e.parentElement) {
      const name = names.find((n) => getComputedStyle(e).getPropertyValue(n) !== getComputedStyle(/** @type {Element} */ (e.parentElement)).getPropertyValue(n));
      if (name) by = `<${e.localName}${[...e.attributes].map((a) => ` ${a.name}="${a.value}"`).join("")}> sets ${name} again`;
    }
    return { root: at(root), here: at(el.parentElement ?? root), by };
  }, names);

/**
 * Puts a part's first words into its example, so that every look says the same: Figma has one default for a property in
 * all of a part's looks, and a width can only match if the words do.
 * @param {Page} page @param {string} root @param {PartMap} map @param {ReadonlySet<MapLayer>} [absent] the layers its example doesn't have
 */
export async function setWords(page, root, map, absent) {
  for (const l of flat(map.tree, absent)) {
    const words = l.kind === "text" && map.props.find((p) => p.name === l.prop)?.default;
    if (!words) continue;
    const pieces = await putWords(page, within(l.at), words);
    if (pieces !== 1) throw new Error(`${whose(l.name)} words aren't one piece of text of its own, but ${pieces}. Point "at" at the element that holds them.`);
  }
}

/** A part's place on the page. An inline part stands in a line of text, and is as tall as the line. @param {Page} page @param {string} root */
export const boxOf = (page, root) =>
  page.locator(root).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const over = s.display === "inline" && s.lineHeight !== "normal" ? (parseFloat(s.lineHeight) - r.height) / 2 : 0;
    return { x: r.x, y: r.y - over, width: r.width, height: r.height + 2 * over };
  });

/**
 * A part's layers in the look the page shows, measured and tied.
 * @param {{
 *   page: Page, map: PartMap, look: Look, variables: readonly Variable[], styles: Map<string, TextStyle>, parts: readonly PartMap[],
 *   lacks?: (font: string) => boolean, copies?: Copy[], absent?: ReadonlySet<MapLayer>, layers?: Drawn[], shows?: (all: Shown[]) => void,
 * }} at `parts`: all the kit's, of which some are copied here; `lacks`: told of a font the words weren't drawn in, it says
 *   whether to go on without; `copies`: takes each copy as it is drawn here, to be held beside its part once that is measured;
 *   `absent`: the layers this look's story doesn't have; `layers`: takes each layer, and those too; `shows`: takes what shows in it
 * @returns {Promise<Layer>}
 */
export async function layersOf({ page, map, look, variables, styles, parts, lacks, copies = [], absent, layers = [], shows }) {
  const theme = /** @type {"Light" | "Dark"} */ (look.Theme);

  /** The elements other layers have: those of the map's, and those copies are found by. */
  const mapped = () => flat(map.tree, absent).flatMap((l) => (l.at !== undefined ? [within(l.at)] : l.kind === "copy" ? parts.filter((p) => p.key === l.of).map((p) => `${MARKED} ${rootOf(p, l.look?.(look))}`) : []));

  /** The elements whose layers show all that is in them: copies, drawings and slots. @type {string[]} */
  const shown = map.tree.kind === "frame" ? [] : [MARKED];
  /** Those whose layers show the words in them. @type {string[]} */
  const told = [];
  /** Those that a property of the part gives. @type {{ prop: string, at: string[] }[]} */
  const by = [];

  /**
   * @param {MapLayer} l @param {Layer} [row] the layer it is in
   * @param {Partial<import("./places.mjs").Standing> & Pick<Partial<Found>, "held" | "m"> & { own?: Layer["fields"], fills?: boolean, same?: boolean, inset?: Record<string, number>, round?: Round }} [there]
   *   how it stands in that one; `own`: how far from its sides, when it is out of its row; `fills`: it fills it; `same`: both are one element;
   *   `inset`: the room beside it, for a box of the map's own; `round`: for one with no element of its own, what it takes from the box it is in
   * @returns {Promise<Layer>}
   */
  const layer = async (l, row, { own, fills, same, inset = {}, round, hidden, clear, room, deep, path, beyond = {}, held, m: stands } = {}) => {
    /** @type {Layer["place"]} */
    const place = own || l.place === "centred" ? "own" : l.place;
    // In the middle of what its box's lines leave, as in a browser: a line at one side moves that.
    const line = (/** @type {string} */ side) => Number(row?.fields[`stroke${side}Weight`]?.value ?? 0);
    const middle = (/** @type {string} */ near, /** @type {string} */ far) => ({ value: (line(near) - line(far)) / 2, plain: "layout" });
    const at = l.place === "centred" ? { middleX: middle("Left", "Right"), middleY: middle("Top", "Bottom") } : own;
    /** @type {Layer} */
    const made = { name: l.name, kind: l.kind, ...(place ? { place } : {}), ...(hidden ? { hidden } : {}), fields: { ...at }, ...(l.prop ? { prop: l.prop } : {}) };
    layers.push({ of: l, made });
    const selector = within(l.at);
    // What is out of the row can't fill it.
    const fill = fills && (!place || place === "row");
    if (fill) made.fields.layoutSizingHorizontal = { value: "FILL", plain: "layout" };
    const unseen = { value: 0, plain: "nobody sees it where it is drawn (opacity, or visibility)" };
    if (l.kind === "copy") {
      const part = parts.find((p) => p.key === l.of);
      made.of = l.of;
      made.look = asPartHas(l.look ? l.look(look) : { Theme: theme }, part);
      if (l.set) made.set = l.set;
      /** What is in its slots by the map, and whether all of that was found. @type {string[]} */
      const but = [];
      let all = true;
      for (const [name, held] of Object.entries(l.slots ?? {})) {
        const its = await find(held, undefined, path ? { at: path, copy: true } : undefined);
        but.push(...elements(its).map((e) => e.path));
        all &&= its.every((f) => f.hidden || f.path !== undefined || f.held);
        (made.slots ??= {})[name] = await hold(its, undefined, { gives: Boolean(path) });
      }
      said(made, pulled(made, beyond, row));
      // One in something that is closed isn't seen here, and is as its part once that opens.
      const shows = path && !hidden && !clear ? await showsIn(page, path, { but }) : undefined;
      if (clear) made.fields.opacity = unseen;
      else if (path && shows) copies.push({ made, at: l.at ?? (part && rootOf(part, made.look)), m: await measure(page, path, part?.tree.kind === "shape" ? "shape" : "frame"), size: await boxOf(page, path), fill: Boolean(fill || own), ...(all && { shows }) });
      return made;
    }
    const placeless = l.kind === "slot" && l.at === undefined;
    const found = held ?? (await find(l.layers ?? [], selector));
    if (l.prop !== undefined) by.push({ prop: l.prop, at: placeless ? elements(found).map((e) => e.path) : [selector] });
    /** What it holds, in the order of the page, and the room beside some of it. @type {Pick<import("./measure.mjs").Measured, "order" | "inset">} */
    let stood = {};
    if (placeless && row) {
      for (const f of ["layoutMode", "counterAxisAlignItems", "itemSpacing"]) if (row.fields[f]) made.fields[f] = row.fields[f];
      const { layoutMode, height, top, bottom } = row.fields;
      if (fill && (layoutMode?.value === "HORIZONTAL" || height || (top && bottom))) made.fields.layoutSizingVertical = { value: "FILL", plain: "layout" };
    } else if (l.bare) {
      const m = stands ?? (await together(found))?.m;
      Object.assign(made.fields, m?.fields);
      for (const [side, n] of Object.entries(inset)) made.fields[`padding${side}`] = { value: n, plain: "how far it stands from the edge of the box round it" };
      said(made, spread(m?.notes ?? [], found));
      stood = m ?? {};
    } else {
      if (l.kind === "shape") await drawing(l.name, selector);
      const lines = l.layers?.length === 1 && l.layers[0].kind === "text" && within(l.layers[0].at) === selector;
      const as = lines ? "lines" : l.kind === "slot" ? "frame" : l.kind;
      const m = await marked(page, elements(found), () => tiesOf(page, selector, as, variables, theme)).catch((cause) => {
        throw new Error(`${l.name} can't be drawn. ${cause.message.split("\n")[0]}`, { cause });
      });
      stood = m;
      Object.assign(made.fields, m.fields);
      if (!m.painted && (l.kind !== "text" || m.fills.length)) made.fills = m.fills;
      if (!m.painted && l.kind !== "text") made.strokes = m.strokes;
      if (m.shadows) made.shadows = m.shadows;
      if (m.path) made.path = m.path;
      await ringed(made, m, l, selector);
      said(made, [...spread(m.notes, found), ...pulled(made, beyond, row)]);
      if (l.wide) made.fields.width = { value: (await boxOf(page, selector)).width, plain: "it fills its place; this is the width it is drawn at" };
      if (l.kind === "text") {
        const { words, says } = await wordsOf(page, selector, { mapped: mapped(), whole: l.prop === undefined });
        made.words = words;
        if (!hidden) said(made, says);
        // The box shows as much of its own words as of itself, and wears what they do.
        if (same) delete made.fields.opacity;
        else {
          if (m.wears?.length) said(made, [`Their element has ${m.wears.join(" and ")}, which isn't drawn round words. Map it as a frame with its words in it.`]);
          if (!made.fields.width && m.its?.width) made.fields.width = m.its.width;
        }
        if (!made.fields.width && room) made.fields.width = { value: room, plain: "as wide as their element is drawn" };
        const family = String(made.fields.fontFamily?.value);
        const other = await otherFont(page, selector, family);
        if (other && !lacks?.(family)) {
          const why = `names ${family}, but the browser drew it in ${other}. Load the font in your examples, or install it on this computer, or its sizes would be another font's.`;
          throw new Error(`${l.name} ${why}`, { cause: new Error(why) });
        }
        const weight = Number(made.fields.fontWeight?.value);
        const has = await otherWeight(page, family, weight);
        if (has) {
          made.fields.fontWeight = { value: has.drawn, plain: `font-weight: ${weight}, which the page has no file for` };
          const how = has.thickened ? ". The browser thickens that itself, and Figma can't. Load that weight in your examples" : ", as the browser does";
          said(made, [`Its CSS asks for ${family} in ${weight}, and the page has it in ${has.has.join(" and ")} only: it is drawn in ${has.drawn}${how}.`]);
        }
        // Which side its lines stand to shows only where they have room.
        const kept = own?.left && own.right;
        if (fill || kept) delete made.fields.width;
        if (!fill && !kept && !made.fields.width) delete made.fields.textAlignHorizontal;
        if (l.style) styled(made, forLook(l.style, look));
      }
    }
    if (clear) made.fields.opacity = unseen;
    const boxed = ["frame", "slot"].includes(l.kind) && !placeless && !l.bare;
    if (boxed && !hidden) await placeSizes(made, selector, { row, fill, deep: deep && !own && found.some(standsInRow), beyond, asks: l === map.tree && l.wide === undefined });
    const inside = await hold(found, made, held ? round : { box: selector, order: stood.order, inset: stood.inset });
    // What it holds takes a share of the box round it only when the slot does.
    if (placeless && row && inside.some((i) => !i.hidden && i.fields.layoutSizingHorizontal?.value === "FILL")) made.fields.layoutSizingHorizontal = { value: "FILL", plain: "layout" };
    if (made.fields.layoutMode?.value === "HORIZONTAL" && inside.some((i) => !i.hidden && i.fields.layoutSizingHorizontal?.value === "FILL")) pack(made, "something in it takes what is left");
    // Figma gives a box with nothing in its row 100 by 100.
    if (boxed && !inside.some((i) => (i.place ?? "row") === "row" && !i.hidden)) drawnAt(made, await boxOf(page, selector), "nothing in it makes its size: this is as it is drawn", { fill, beyond });
    // What takes the rest of its row is as wide as that is.
    if (made.fields.layoutSizingHorizontal) delete made.fields.width;
    // The keyboard's ring is drawn over what a box holds, a shadow under it.
    const rings = made.layers ?? [];
    const under = rings.filter((r) => r.name !== FOCUS);
    if (inside.length || rings.length) made.layers = [...under, ...inside, ...rings.filter((r) => r.name === FOCUS)];
    return made;
  };

  /** Stops at a drawing that isn't one: Figma takes the markup of an <svg>, and nothing else. @param {string} name @param {string} selector */
  const drawing = async (name, selector) => {
    const [is, holds] = await page.locator(selector).first().evaluate((el) => [el.localName, el.querySelector("svg") !== null]);
    if (is !== "svg") throw new Error(`${name} is a drawing in its map (shape), and its element is <${is}>. ${holds ? 'Point "at" at the <svg> in it.' : "Only an <svg> can be drawn: map it as a frame."}`);
  };

  /**
   * Gives a layer the size it is drawn at, where it has none, and isn't as large as its place leaves it.
   * @param {Layer} made @param {{ width?: number, height?: number }} size @param {string} plain
   * @param {{ fill?: boolean, beyond: Record<string, number> }} there
   */
  const drawnAt = ({ fields }, size, plain, { fill, beyond }) => {
    for (const [field, near, far] of /** @type {const} */ ([["width", "Left", "Right"], ["height", "Top", "Bottom"]])) {
      const n = size[field];
      if (n === undefined || fields[field] || (field === "width" && fill) || (fields[near.toLowerCase()] && fields[far.toLowerCase()])) continue;
      fields[field] = { value: n - (beyond[near] ?? 0) - (beyond[far] ?? 0), plain };
    }
  };

  /**
   * The size of a box whose place makes it, not what it holds: one that shares its row, or is stretched. As tall as its row
   * makes it (`deep`), it fills that in Figma too. A part has no place, so its width is its map's to say.
   * @param {Layer} made @param {string} selector @param {{ row?: Layer, fill?: boolean, deep?: boolean, beyond: Record<string, number>, asks?: boolean }} there
   */
  const placeSizes = async (made, selector, { row, deep, asks, ...there }) => {
    const { width, height } = await sizesOf(page, selector);
    /** What its place makes, and its own least doesn't. @param {{ drawn: number, held: number }} size @param {string} least */
    const placed = ({ drawn, held }, least) => (Math.abs(drawn - held) > 0.5 && !(Math.abs(Number(made.fields[least]?.value) - drawn) < 0.5) ? drawn : undefined);
    const fillsDown = deep && row?.fields.layoutMode?.value === "HORIZONTAL" && !made.fields.height && placed(height, "minHeight") !== undefined;
    if (fillsDown) made.fields.layoutSizingVertical = { value: "FILL", plain: "layout" };
    drawnAt(made, { width: row && placed(width, "minWidth"), height: fillsDown ? undefined : placed(height, "minHeight") }, "its place makes its size: this is as it is drawn", there);
    const wide = placed(width, "minWidth");
    if (asks && wide && !made.fields.width) said(made, [`Its place makes it ${Math.round(wide)} px wide here, and it is drawn as wide as what it holds, ${Math.round(width.held)} px. Say in its map how wide to draw it, such as wide: 320, or that it doesn't fill its place, wide: false.`]);
    const { fields } = made;
    const down = fields.layoutMode?.value === "VERTICAL";
    const { drawn, held } = down ? height : width;
    const free = down ? !fields.height && !(fields.top && fields.bottom) : !fields.width && !there.fill && !(fields.left && fields.right);
    if (free && Math.abs(drawn - held) <= 0.5) pack(made, "it is as long as what it holds");
  };

  /** The notes on how a box spreads what it holds, with what a slot that has no element of its own has to do with it. @param {string[]} notes @param {Found[]} held */
  const spread = (notes, held) => {
    const [slot] = held.filter((f) => f.l.kind === "slot" && f.l.at === undefined && Number(f.held?.length) > 1);
    const says = slot && `What ${slot.l.name} holds has the gaps of the box round it, since the slot has no "at": put all of that into one such box in the slot.`;
    return notes.map((n) => (says && n.startsWith("The gaps between what it holds differ") ? `${n} ${says}` : n));
  };

  /** A row with nothing to spread is packed, or Figma would leave its gap out. @param {Layer} made @param {string} why */
  const pack = ({ fields }, why) => {
    if (fields.primaryAxisAlignItems?.value === "SPACE_BETWEEN") fields.primaryAxisAlignItems = { value: "MIN", plain: `layout: ${why}, so there is nothing to spread` };
  };

  /** The element a part is found by, in a look as near this one as it has. @param {PartMap} part @param {Look} [of] */
  const rootOf = (part, of) => forLook(part.root, of ?? { ...looksOf(part)[0], Theme: theme });

  /** The elements of what a layer holds, by the numbers that lead to each; `one`: that of the map's own box it is in. @param {Found[]} held @param {string} [to] @param {string} [one] @returns {{ path: string, is: string, one?: string }[]} */
  const elements = (held, to = "", one = undefined) =>
    held.flatMap((f, n) => {
      const is = `${to}${n}`;
      const box = one ?? (f.l.bare ? is : undefined);
      if (f.held) return elements(f.held, `${is}.`, box);
      return f.path && !f.words ? [{ path: f.path, is, ...(box ? { one: box } : {}) }] : [];
    });

  /** How several things stand in a box of the map's own, and how wide they are together. @param {Found[]} held */
  const together = async (held) => {
    const things = elements(held).map((e) => ({ ...e, one: e.one ?? e.is }));
    if (things.length < 2) return undefined;
    const { path, width } = await around(page, things.map((t) => t.path));
    return { width, m: await marked(page, things, () => tiesOf(page, path, "box", variables, theme)) };
  };

  /** A box of the map's own, by what it holds. @param {MapLayer} l @param {Found[]} held @returns {Promise<Found>} */
  const ownBox = async (l, held) => {
    const there = held.filter((f) => !f.hidden);
    if (held.length && !there.length) return { l, held, hidden: true, paint: 0, ...(held.every((f) => f.gone) ? { gone: true } : {}) };
    // Where these stand in the box round it isn't where they stand in it.
    for (const f of held) for (const k of /** @type {const} */ (["fields", "beyond"])) delete f[k];
    const { m, width: wide = there[0]?.wide ?? there[0]?.short?.wide } = (await together(held)) ?? {};
    const shares = there.map((f) => f.share ?? 0);
    const share = m?.fields.layoutMode?.value === "VERTICAL" ? Math.max(...shares) : Math.min(1, shares.reduce((n, f) => n + f, 0));
    const short = there.find((f) => isAsWide(f, wide))?.short;
    const box = { l, held, paint: Math.max(0, ...there.map((f) => f.paint)), ...(m ? { m } : {}), ...(share ? { share, wide } : short ? { short } : {}) };
    return share ? filled(box) : box;
  };

  /** Whether one that is short of the box round it is as wide as this. @param {Found} f @param {number} [wide] */
  const isAsWide = (f, wide) => f.short !== undefined && Math.abs(f.short.wide - Number(wide)) < 0.5;

  /** A box of the map's own that fills the one round it, or does so with the room beside it: what is as wide as it is fills it. @param {Found} f @returns {Found} */
  const filled = (f) => {
    const wide = f.short?.wide ?? f.wide;
    return { ...f, ...f.short, ...(f.held ? { held: f.held.map((h) => (isAsWide(h, wide) ? { ...filled(h), room: undefined } : h)) } : {}) };
  };

  /**
   * Finds what a layer holds, and how each stands in it, before the layer is measured.
   * @param {readonly MapLayer[]} held @param {string} [box] the layer's element, if it has one of its own
   * @param {{ at: string, copy?: boolean }} [round] else the box it is in; `copy`: the layer is a slot of one
   * @returns {Promise<Found[]>}
   */
  const find = async (held, box, round) => {
    const inBox = box ?? round?.at;
    // What is in a box of the map's own is, on the page, in the one round that.
    /** @param {readonly MapLayer[]} some @returns {MapLayer[]} */
    const through = (some) => some.flatMap((l) => (l.bare ? through(l.layers ?? []) : [l]));
    const all = through(held);
    /** A copy's element, when the map doesn't say. @param {MapLayer} l @param {boolean} [always] among those that every look has @returns {import("./places.mjs").Copied | undefined} */
    const copied = (l, always = false) => {
      const of = (/** @type {MapLayer} */ c) => {
        const part = c.kind === "copy" && c.at === undefined && parts.find((p) => p.key === c.of);
        return part ? rootOf(part, c.look?.(look)) : undefined;
      };
      const mine = of(l);
      const alike = all.filter((c) => mine && of(c) === mine && !(always && c.sometimes));
      return mine ? { of: mine, nth: alike.indexOf(l), many: alike.length, parts: parts.filter((p) => p !== map).map((p) => rootOf(p)), beside: all.flatMap((c) => (c.at === undefined ? [] : [within(c.at)])) } : undefined;
    };
    /** @type {Map<MapLayer, Found>} */
    const found = new Map();
    for (const l of all) {
      /** @param {ReturnType<typeof copied> | string} find @returns {ReturnType<typeof placeOf>} */
      const placed = async (find) => (find ? placeOf(page, { find, box: inBox ?? null, root: MARKED, words: l.kind === "text", slot: !box && round?.copy }) : { paint: 0 });
      let find_ = l.at === undefined && l.kind !== "text" ? copied(l) : within(l.at);
      let gone = absent?.has(l);
      let { like, ...there } = await placed(find_);
      // As many as there are of those that every look has: it is the others that aren't here.
      if (inBox && like !== undefined && typeof find_ === "object" && like === copied(l, true)?.many) {
        gone = l.sometimes;
        if (!gone) ({ like, ...there } = await placed((find_ = copied(l, true))));
      }
      if (gone) {
        found.set(l, { l, gone, hidden: true, paint: 0 });
        continue;
      }
      // Its place in the box round its slot isn't its place in the slot.
      if (!box) for (const f of /** @type {const} */ (["fields", "beyond"])) delete there[f];
      const placeless = l.kind === "slot" && l.at === undefined;
      found.set(l, {
        l, ...there,
        ...(inBox && like !== undefined && find_ && typeof find_ !== "string" ? { lost: { ...find_, like } } : {}),
        ...(l.kind === "text" && within(l.at) === inBox ? { words: true } : {}),
        ...(placeless ? { held: await find(l.layers ?? [], undefined, box ? { at: box } : round) } : {}),
      });
      // A slot with no place of its own is wherever its row has things. Where the map says what it starts with, that is what is drawn.
      const at = placeless ? box : (there.path ?? within(l.at));
      if (l.kind !== "frame" && at && !(l.kind === "slot" && l.layers?.length)) (l.kind === "text" ? told : shown).push(at);
    }
    /** @param {readonly MapLayer[]} some @returns {Promise<Found[]>} */
    const each = async (some) => {
      const all = [];
      for (const l of some) all.push(found.get(l) ?? (await ownBox(l, await each(l.layers ?? []))));
      return all;
    };
    return each(held);
  };

  /** Whether it takes room in the row of the box it is in. @param {Found} f */
  const standsInRow = ({ l, out, fields, hidden }) => !hidden && (l.place ? l.place === "row" : !out || !fields);

  /**
   * Draws what was found in a layer, in the order of the page.
   * @param {Found[]} held @param {Layer} [row] @param {Round & { box?: string }} [round] `box`: the layer's element, if it has one of its own
   */
  const hold = async (held, row, { box, order = [], inset = {}, to = "", of = 1, ...round } = {}) => {
    const found = held.map((f, n) => (inset[`${to}${n}`] ? filled(f) : f)).map((f) => ({ ...f, share: Math.min(1, (f.share ?? 0) / of) }));
    const { width, left, right, height, top, bottom, layoutSizingHorizontal } = row?.fields ?? {};
    // A box as wide as what it holds has no width to give.
    const gives = Boolean(width || (left && right) || layoutSizingHorizontal || round.gives);
    const sized = gives && (height || (top && bottom));
    const inRow = found.filter(standsInRow);
    const inside = [];
    // Figma shares what is left of a row alike. Where the code doesn't, each is as wide as it is drawn.
    const sharing = inRow.filter((f) => f.share && f.share < 1);
    const even = Math.abs(sharing.reduce((n, f) => n + f.share, 0) - 1) < 0.03 && sharing.every((f) => Math.abs(Number(f.wide) - Number(sharing[0].wide)) < 0.5);
    const between = [...new Set(found.flatMap((f) => f.between ?? []))];
    if (row && between.length) said(row, [`Its map has no frame for ${between.join(" and ")}, which ${between.length > 1 ? "have" : "has"} room, paint or a layout of ${between.length > 1 ? "their" : "its"} own: that isn't drawn.`]);
    for (const [n, { l, gone, lost, words, paint, faded, altered, share, out, moved, fields, ...there }] of found.entries()) {
      const is = `${to}${n}`;
      const at = order.findIndex((on) => on.some((mark) => (words ? mark === "words" : mark === is || mark.startsWith(`${is}.`))));
      const nth = at < 0 ? {} : { nth: at };
      if (gone) {
        /** @type {Layer} */
        const made = { name: l.name, kind: l.kind, hidden: true, fields: {} };
        layers.push({ of: l, made, absent: true });
        inside.push({ layer: made, paint, own: false });
        continue;
      }
      // Moved, it can leave the row only when no other layer, and not the box, would take the room it leaves.
      const own = l.place || !(out || (sized && inRow.length === 1)) ? undefined : fields;
      // In a slot of a copy the row is the other part's, so the map is taken at its word.
      const fills = l.fill ? gives || !row : gives && (share === 1 || (share > 0 && even)) && l.kind !== "shape";
      const made = await layer(l, row, { ...there, own, fills, same: box === within(l.at), inset: inset[is], round: l.bare ? { order: there.m?.order, inset: there.m?.inset, of: share || 1 } : { gives, order, inset, to: `${is}.`, of } });
      if (faded !== undefined) said(made, [`What is round it is partly seen through (opacity: ${Math.round(faded * 100) / 100}), which isn't drawn. Give that element a layer.`]);
      if (altered) said(made, [`What is round it changes how it looks (${altered.join(", ")}), which isn't drawn.`]);
      if (lost) said(made, [`Its element isn't found, so what it takes of its row isn't measured: there ${lost.like === 1 ? "is 1" : `are ${lost.like || "none"}`} like ${parts.find((p) => p.key === l.of)?.name}'s (${lost.of}), and the map has ${lost.many} ${lost.many > 1 ? "copies" : "copy"} of it. Name its element in the map: at.`]);
      if (l.fill && !fills) said(made, ["Its map has it fill its row (fill), which is as wide as what it holds: there is nothing left to fill."]);
      if (!l.place && !own) said(made, out ? ["Its CSS gives it a place of its own; it is drawn in the row."] : moved ? [`Its CSS moves it (${moved}); it is drawn where it was before that.`] : []);
      inside.push({ layer: made, paint, own: Boolean(own), ...nth });
    }
    return inOrder(inside);
  };

  /** @param {Layer} made @param {string[]} notes */
  const said = (made, notes) => {
    if (notes.length) made.note = [made.note, ...notes].filter(Boolean).join(" ");
  };

  /**
   * Takes off a layer's padding what a margin pulls out of the box it is in, where nobody sees that part of it: the box
   * hides it, or it shows nothing but what it holds. Otherwise it is said.
   * @param {Layer} made @param {Record<string, number>} beyond @param {Layer} [box] @returns {string[]}
   */
  const pulled = (made, beyond, box) =>
    Object.entries(beyond).flatMap(([side, n]) => {
      const field = `padding${side}`;
      const has = made.fields[field];
      const left = Math.round((Number(has?.value ?? 0) - n) * 100) / 100;
      const seen = !box?.fields.overflow && (made.fills?.length || made.shadows || made.strokes?.some((v) => v.value.a) || made.layers?.length);
      const by = Math.round(n * 100) / 100;
      if (!has || left < 0 || seen || made.fields[/Left|Right/.test(side) ? "width" : "height"]) return [`A margin puts ${by}px of it outside its box, which isn't drawn.`];
      if (left) made.fields[field] = { value: left, plain: `without the ${by}px outside its box: ${has.tie ? has.tie.replace("Size and type/", "") : has.plain}` };
      else delete made.fields[field];
      return [];
    });

  /**
   * Gives a layer the rings round it, each a layer of its own.
   * @param {Layer} made @param {import("./measure.mjs").Measured} m @param {MapLayer} l @param {string} selector
   */
  const ringed = async (made, m, l, selector) => {
    const { over = 0 } = m;
    const taken = new Set((l.layers ?? []).map((c) => c.name));
    const free = (/** @type {string} */ name) => {
      let as = name;
      for (let n = 2; taken.has(as); n++) as = `${name}-${n}`;
      taken.add(as);
      return as;
    };
    /** @param {string} name @param {import("./rings.mjs").Ring} ring @returns {Layer} */
    const ring = (name, { fields: { strokeWeight, offset, ...rest }, strokes, half = [Infinity, Infinity] }) => {
      const away = Number(offset.value);
      const why = `${offset.tie ? `${offset.tie.replace("Size and type/", "")} is ${away}` : offset.plain}. Figma can't tie a layer's place`;
      const [x, y] = half.map((n) => Math.max(away, -n));
      const fields = { strokeWeight, ...rest, insetX: { value: x, plain: why }, insetY: { value: y - over, plain: over ? `${why}; measured from the line the letters sit in` : why } };
      return { name, kind: "frame", place: "outside", fields, strokes };
    };
    const rings = [...(m.rings ?? []).map((r) => ring(free("ring"), r)), ...(m.ring ? [ring(FOCUS, m.ring)] : [])];
    if (!rings.length) return;
    if (l.kind === "slot") return void m.notes.push("It has a ring round it, which isn't drawn: a slot holds only what is put in it.");
    // Figma would hide it with all else that runs over the edge. Where nothing does, the box needn't hide anything.
    if (made.fields.overflow && rings.some(({ fields: f }) => Number(f.insetX.value) + Number(f.strokeWeight.value) > 0)) {
      if (await hidesNothing(page, selector)) delete made.fields.overflow;
      else m.notes.push("Its ring lies outside it, and Figma hides that with all else that runs over its edge (overflow). It is drawn where nothing in it does.");
    }
    made.layers = rings;
  };

  /**
   * Moves a text layer's type into its text style, the same wherever the style is used. Underlined, it is a style of its
   * own: "Body, underlined 2px thick, 4px below", with what the CSS sets of that.
   * @param {Layer} made @param {string} base
   */
  const styled = (made, base) => {
    const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, textCase, textDecoration, textDecorationThickness: thick, textDecorationOffset, ...rest } = made.fields;
    const set = [thick && !thick.plain?.includes("the browser's own") ? `${thick.value}px thick` : "", textDecorationOffset && !textDecorationOffset.plain?.includes("the browser's own") ? `${textDecorationOffset.value}px below` : ""].filter(Boolean).join(", ");
    const name = !textDecoration ? base : `${base}, ${textDecoration.value === "UNDERLINE" ? "underlined" : "struck through"}${set && ` ${set}`}`;
    const key = `style/${name}`;
    /** @type {TextStyle} */
    const style = { key, name, fields: /** @type {Record<TextField, import("./kit-format.mjs").Value<string | number>>} */ ({ fontFamily, fontSize, fontWeight, lineHeight, ...(letterSpacing ? { letterSpacing } : {}), ...(textCase ? { textCase } : {}), ...(textDecoration ? { textDecoration } : {}), ...(thick ? { textDecorationThickness: thick } : {}), ...(textDecorationOffset ? { textDecorationOffset } : {}) }) };
    takeStyle(styles, style, made.name);
    made.fields = rest;
    made.style = key;
  };

  const tree = await layer(map.tree);
  const left = await leftOut(page, { shown, told, mapped: flat(map.tree).map((l) => within(l.at)) });
  if (left.length) said(tree, [`Its map leaves out ${left.join(", ").replace(/, (?=[^,]*$)/, " and ")}: no layer draws that.`]);
  shows?.((await showsIn(page, MARKED, { by })) ?? []);
  return tree;
}

