// What each thing of a kit holds once it is drawn, by its key and its fields, in the plugin's own terms. So a change
// someone made in Figma can be looked for in the code: whether it is there, and what else is no longer as it was. What
// isn't in here is only the file's: how it is built, what is written about a thing, and the page round the parts.
import { inTheme, isAlike, isTie, NEW_LOOK, PART, themeOf } from "./held.mjs";
import { lookName } from "./kit-format.mjs";

/** @typedef {import("./held.mjs").Held} Held */
/** @typedef {import("./held.mjs").One} One */
/** @typedef {import("./kit-format.mjs").Component} Component */
/** @typedef {import("./kit-format.mjs").Kit} Kit */
/** @typedef {import("./kit-format.mjs").Layer} Layer */
/** @typedef {import("./kit-format.mjs").Look} Look */
/** @template T @typedef {import("./kit-format.mjs").Value<T>} Value */
/**
 * What a thing holds, by its fields, what it is called, and what it is in every theme and look alike. A layer also says
 * where it is: in which look of which part, and through which layers one gets to it from there; `up` is the key of what
 * it is in.
 * @typedef {{ holds: Record<string, Held>, called: string, alike: string, at?: { part: Component, look: Look, path: string[], up?: string } }} Fact
 */

/** What a token's variable holds: its value, or a tie to the token it names. @param {Kit["variables"][number]} token @returns {Held} */
export const valueOf = ({ value }) => (typeof value === "object" && "link" in value ? { tie: value.link } : value);

/**
 * What a token comes to for a field, through its links: `given` has what someone gave some of them in Figma, which goes
 * before the code's. Those could lead to each other.
 * @param {Kit} kit @param {string} key @param {string} [field] @param {ReadonlyMap<string, Held>} [given] @returns {Held | undefined}
 */
export function comesTo(kit, key, field, given = new Map(), steps = 0) {
  const token = kit.variables.find((t) => t.key === key);
  const v = given.get(key) ?? (token && valueOf(token));
  if (v !== undefined && isTie(v)) return steps < 20 ? comesTo(kit, v.tie, field, given, steps + 1) : undefined;
  // Figma has the token of an opacity as a percentage.
  return field === "opacity" && typeof v === "number" ? v / 100 : v;
}

/** Whether a token of the code has a name someone gave one of theirs: in the kit, or in the stylesheet. @param {Kit["variables"][number]} token @param {string} name */
export const isNamed = (token, name) => isAlike(token.name, name) || (token.css !== null && isAlike(token.css, name));

/** @param {Value<import("./kit-format.mjs").Rgba> | Value<string | number>} v @returns {One} */
const held = (v) => (v.tie ? { tie: v.tie } : v.value);
/** @param {Value<string | number> | undefined} v @param {One} start what Figma starts with */
const or = (v, start) => (v ? held(v) : start);

/** A gradient, in hundredths, since less than that of one nobody sees. `way`: how far along it a point across and one down are, and where it starts. @param {readonly number[]} way @param {number} shows @param {{ at: number, colour: One }[]} stops @returns {One} */
export const gradient = (way, shows, stops) => ({ gradient: stops.map((s) => s.colour), way: [...way, shows, ...stops.map((s) => s.at)].map((n) => n * 100) });
/** @param {NonNullable<Layer["fills"]>} [list] */
export const paintsOf = (list = []) => list.map((v) => ("stops" in v ? gradient([v.across, v.down, v.start], 1, v.stops.map((s) => ({ at: s.at, colour: held(s) }))) : held(v)));
/** @param {import("./kit-format.mjs").Shadow} s @returns {One} */
export const shadowOf = (s) => ({ shadow: s.inside ? "an inner shadow" : "a shadow", has: [s.x, s.y, s.blur, s.spread, s.colour].map(held) });

const CORNERS = ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"];
const SIDES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"];
/** What a line has beside its colour, and only where there is one. */
export const LINE = ["strokeAlign", "strokeWeight", ...SIDES];
/** How a layer out of the row says where it is, by the kit's names for it. */
const FROM = { left: "left", right: "right", top: "top", bottom: "bottom", middleX: "middle, across", middleY: "middle, down" };

/** @typedef {Record<string, Value<string | number> | undefined>} Fields */
/** Several fields that have a value each, or none of them. @param {string[]} names @param {Fields} fields @param {One} start @returns {Record<string, Held>} */
const each = (names, fields, start) => Object.fromEntries(names.map((f) => [f, or(fields[f], start)]));
/** @param {Fields} fields @returns {Record<string, Held>} */
const underline = ({ textDecoration: line, textDecorationOffset: far, textDecorationThickness: thick }) => ({
  textDecoration: line?.value ?? "NONE",
  ...(line?.value === "UNDERLINE" ? { underlineDistance: far?.value ?? "Figma's own", underlineThickness: thick?.value ?? "Figma's own" } : {}),
});
/** What a text style says. @param {Kit["textStyles"][number]["fields"]} fields @returns {Record<string, Held>} */
export const styleHolds = (fields) => ({
  ...each(["fontFamily", "fontWeight", "fontSize", "lineHeight"], fields, null),
  letterSpacing: or(fields.letterSpacing, 0),
  textCase: fields.textCase?.value ?? "ORIGINAL",
  ...underline(fields),
});

/** Where a layer is in what holds it. @param {Layer} layer @returns {Record<string, Held>} */
function placeHolds({ place = "row", fields }) {
  if (place === "row") return { place: "in its row" };
  const from = Object.fromEntries(Object.entries(fields).map(([f, v]) => [f, v.value]));
  const says = place === "outside" ? each(["insetX", "insetY"], fields, null) : Object.fromEntries(Object.entries(FROM).flatMap(([f, side]) => (f in from ? [[`distance from the ${side}`, from[f]]] : [])));
  return { place: "out of its row", ...says };
}

/** Its size, and how that follows from what it holds or is in. @param {Fields} fields @param {boolean} row whether it lays out what it holds @returns {Record<string, Held>} */
function sizeHolds(fields, row) {
  const way = (/** @type {string} */ size, /** @type {string} */ near, /** @type {string} */ far) => (fields[size] || (fields[near] && fields[far]) ? "FIXED" : "HUG");
  const given = (/** @type {string[]} */ names) => names.filter((f) => fields[f]);
  return {
    ...each(given(["width", "height"]), fields, null),
    ...each(row ? ["minWidth", "maxWidth", "minHeight", "maxHeight"] : given(["minWidth", "maxWidth", "minHeight", "maxHeight"]), fields, null),
    ...(row || fields.layoutSizingHorizontal ? { layoutSizingHorizontal: or(fields.layoutSizingHorizontal, way("width", "left", "right")) } : {}),
    ...(row ? { layoutSizingVertical: or(fields.layoutSizingVertical, way("height", "top", "bottom")) } : {}),
  };
}

/** @param {Layer} layer @returns {Record<string, Held>} */
function boxHolds({ kind, layers, fields, fills, strokes = [], shadows = [] }) {
  const row = Boolean(kind === "slot" || layers?.length || fields.layoutMode);
  const some = (/** @type {string[]} */ names) => names.some((f) => fields[f]);
  return {
    ...(row ? {
      ...each(["layoutMode"], fields, "HORIZONTAL"),
      ...each(["primaryAxisAlignItems", "counterAxisAlignItems"], fields, "MIN"),
      clipsContent: fields.overflow?.value === "HIDDEN",
      ...each(["paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing"], fields, 0),
      order: (layers ?? []).map((l) => l.name).join(", "),
    } : {}),
    ...sizeHolds(fields, row),
    fills: paintsOf(fills),
    strokes: strokes.map(held),
    effects: shadows.map(shadowOf),
    ...(strokes.length ? { strokeAlign: or(fields.strokeAlign, "INSIDE"), ...(some(SIDES) ? each(SIDES, fields, 0) : each(["strokeWeight"], fields, 1)) } : {}),
    ...(some(CORNERS) ? each(CORNERS, fields, 0) : each(["cornerRadius"], fields, 0)),
    ...each(["cornerSmoothing"], fields, 0),
    ...each(["opacity"], fields, 1),
  };
}

/** @param {Layer} layer @param {Kit} kit @returns {Record<string, Held>} */
function textHolds({ fields, fills, style, prop, words }, kit) {
  const styled = kit.textStyles.find((s) => s.key === style)?.fields;
  const fill = fields.layoutSizingHorizontal?.value === "FILL";
  const breaks = fill || fields.width || (fields.left && fields.right);
  const cut = fields.textTruncation !== undefined;
  return {
    ...(style ? { textStyle: { tie: style } } : {}),
    ...(prop === undefined ? { characters: words ?? "" } : {}),
    fills: paintsOf(fills),
    ...each(["opacity"], fields, 1),
    ...(fields.fontSize ? { fontSize: fields.fontSize.value } : {}),
    ...underline({ ...styled, ...fields }),
    ...each(["textAlignHorizontal"], fields, "LEFT"),
    textAutoResize: breaks ? "HEIGHT" : "WIDTH_AND_HEIGHT",
    ...(fields.width ? { width: held(fields.width) } : {}),
    ...(fill ? { layoutSizingHorizontal: "FILL" } : {}),
    textTruncation: cut ? "ENDING" : "DISABLED",
    maxLines: cut ? Number(fields.maxLines?.value ?? 1) : null,
  };
}

/** Its look, how large it is, its words, and what it holds in its part's slots. @param {Layer} layer @param {Kit} kit @returns {Record<string, Held>} */
function copyHolds({ of = "", look = {}, set = {}, slots = {}, fields }, kit) {
  const props = kit.components.find((c) => c.key === of)?.props ?? [];
  return {
    look: `${of}/${lookName(look)}`,
    // One that keeps to both sides is as large as they leave it.
    ...(fields.left && fields.right ? {} : { layoutSizingHorizontal: fields.layoutSizingHorizontal ? "FILL" : PART }),
    ...(fields.top && fields.bottom ? {} : { layoutSizingVertical: PART }),
    ...Object.fromEntries(props.flatMap((p) => (p.kind === "TEXT" ? [[`set ${p.name}`, set[p.name] ?? p.default ?? ""]] : []))),
    // One with nothing that shows is hidden, or it would keep the room of what was in it.
    ...Object.fromEntries(Object.entries(slots).flatMap(([name, layers]) => [[`order of ${name}`, layers.map((l) => l.name).join(", ")], [`visibility of ${name}`, layers.some((l) => !l.hidden) ? "shown" : "hidden"]])),
  };
}

/** @param {Layer} layer @returns {Record<string, Held>} */
const shapeHolds = ({ fields }) => ({ layoutMode: "NONE", ...sizeHolds(fields, false), fills: [], clipsContent: false, ...each(["opacity"], fields, 1) });

/** What the kit says of each thing, by its key. A slot's place in a key, and a property in a field, have the kit's names, where Figma has numbers of its own. @param {Kit} kit */
export function factsOf(kit) {
  /** @type {Map<string, Fact>} */
  const facts = new Map();
  for (const token of kit.variables) facts.set(token.key, { holds: { "": valueOf(token) }, called: token.name, alike: token.key.replace(/^Colour (light|dark)\//, "Colour/") });
  for (const { key, name, fields } of kit.textStyles) facts.set(key, { holds: styleHolds(fields), called: `The text style ${name}`, alike: key });
  for (const part of kit.components) for (const { look, tree } of part.variants) {
    /** @param {Layer} layer @param {string} key @param {string[]} path @param {string} [up] */
    const add = (layer, key, path, up) => {
      const at = { part, look, path, ...(up === undefined ? {} : { up }) };
      const [called, alike] = [[part.name, ...path].join(", "), [part.key, ...path].join("\n")];
      const its = layer.kind === "text" ? textHolds(layer, kit) : layer.kind === "copy" ? copyHolds(layer, kit) : layer.kind === "shape" ? shapeHolds(layer) : boxHolds(layer);
      facts.set(key, { holds: { visible: layer.hidden ? "hidden" : "shown", ...(up === undefined ? {} : placeHolds(layer)), ...its }, called, alike, at });
      // The code's colours go on what a drawing is made of, and are one for all of it. One in several colours has its own.
      const { fills, strokes, fields } = layer;
      if (layer.kind === "shape" && (fills || strokes)) facts.set(`${key}/drawing`, { holds: { fills: paintsOf(fills), strokes: paintsOf(strokes), ...(strokes?.length ? each(["strokeWeight"], fields, 1) : {}) }, called, alike: `${alike}\n/drawing`, at: { ...at, up: key } });
      for (const l of layer.layers ?? []) add(l, `${key}/${l.name}`, [...path, l.name], key);
      for (const [slot, layers] of Object.entries(layer.slots ?? {})) for (const l of layers) add(l, `${key}/${slot}/${l.name}`, [...path, slot, l.name], key);
    };
    add(tree, `${part.key}/${lookName(look)}`, []);
  }
  return facts;
}

/**
 * What the name of a look someone made says. Words that aren't the code's are as `called` has them; where they aren't a
 * value of a property of its, they stand alone.
 * @param {string} name @param {Component} part @param {(words: string) => string} called @returns {Look}
 */
function lookCalled(name, { variants }, called) {
  return Object.fromEntries(name.split(", ").map((said) => {
    const [p, ...rest] = said.split("=");
    const value = rest.join("=");
    if (!value || !Object.hasOwn(variants[0].look, p)) return [called(said), ""];
    return [p, variants.some((v) => v.look[p] === value) ? value : called(value)];
  }));
}
/**
 * The facts with those of the looks someone made: until the code has one, it is as the look of the code's it was made
 * from. What is another in it is a change of its own.
 * @param {ReadonlyMap<string, Fact>} facts @param {readonly { keys: string[], field: string, now: Held }[]} changes @param {(words: string) => string} [called]
 */
export function withLooks(facts, changes, called = (words) => words) {
  const all = new Map(facts);
  for (const { keys, field, now } of changes) for (const key of field === NEW_LOOK ? keys : []) {
    const from = inTheme(field, now, themeOf(key));
    const at = typeof from === "string" ? facts.get(from)?.at : undefined;
    if (typeof from !== "string" || !at || at.up !== undefined || all.has(key) || !key.startsWith(`${at.part.key}/`)) continue;
    const look = lookCalled(key.slice(at.part.key.length + 1), at.part, called);
    const anew = (/** @type {string} */ k) => key + k.slice(from.length);
    for (const [k, fact] of facts) {
      if (!fact.at || (k !== from && !k.startsWith(`${from}/`))) continue;
      const { up, ...its } = fact.at;
      all.set(anew(k), { ...fact, at: { ...its, look, ...(up === undefined ? {} : { up: anew(up) }) } });
    }
  }
  return all;
}

/** @param {Look} look */
const said = (look) => Object.entries(look).map(([p, value]) => [p, value].filter(Boolean).join("=")).join(", ");
/** Which of a part's looks are meant, by what they have alike: nothing when it is all of them. @param {readonly Look[]} some @param {readonly Look[]} all */
export function looksSaid(some, all) {
  const has = (/** @type {readonly Look[]} */ looks, /** @type {string} */ p) => [...new Set(looks.map((l) => l[p]))];
  const apart = Object.keys(some[0]).map((p) => ({ p, values: has(some, p) })).filter(({ p, values }) => values.length < has(all, p).length);
  if (all.filter((l) => apart.every(({ p, values }) => values.includes(l[p]))).length === some.length) return said(Object.fromEntries(apart.map(({ p, values }) => [p, values.join(" or ")])));
  return `${some.slice(0, 3).map(said).join(" and ")}${some.length > 3 ? ` and ${some.length - 3} more look${some.length > 4 ? "s" : ""}` : ""}`;
}

/** What the keys of one change are of, to a person: its part, the looks where that isn't all that have it, and the layers down to it. @param {ReadonlyMap<string, Fact>} facts */
export function namesIn(facts) {
  /** @type {Map<string, Look[]>} */
  const looks = new Map();
  for (const { alike, at } of facts.values()) if (at) looks.set(alike, [...(looks.get(alike) ?? []), at.look]);
  return (/** @type {readonly string[]} */ keys) => {
    const its = keys.flatMap((k) => facts.get(k) ?? []);
    const [first] = its;
    if (!first?.at) return first?.called;
    const which = looksSaid(its.flatMap((f) => (f.at ? [f.at.look] : [])), looks.get(first.alike) ?? []);
    return [first.at.part.name, ...(which ? [which] : []), ...first.at.path].join(", ");
  };
}
