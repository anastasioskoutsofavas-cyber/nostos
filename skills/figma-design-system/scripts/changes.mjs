// The changes someone made in Figma, as the plugin hands them over, and what the code has beside each. They come from
// outside the project: what isn't of their shape is refused, and what is in them is only ever a name or a value.
import { comesTo, factsOf, isNamed, LINE, valueOf, withLooks } from "./facts.mjs";
import { inTheme, isOwn, isTie, isUnseen, meets, NEW_LOOK, ownName, quoted, same, themeOf, tiesIn } from "./held.mjs";

/** @typedef {import("./held.mjs").Held} Held */
/** @typedef {import("./held.mjs").One} One */
/** @typedef {import("./kit-format.mjs").Kit} Kit */
/**
 * A change, the same for each of its keys: what the field was given, what it has now, the code's by then where that is
 * another, and what else came with it, such as how wide a new line is. A colour of the theme that a thing is in goes
 * without that. A layer that was deleted has the field "layer". A token someone made has a key of its own, "own/", the
 * collection it belongs in and its name, and was null; what is tied to it has that key. A look someone made has the field
 * "new look", and is now the look of the code's it was made from; what is another in it is said beside that, by the key
 * the code would have for it.
 * @typedef {{ keys: string[], field: string, was: Held, now: Held, code?: Held, along?: Record<string, Held> }} Change
 */
/**
 * `drawn`: the commit the file was last drawn from; `kit`: that of the kit in the plugin's window; `stays`: in words, what
 * only Figma has.
 * @typedef {{ format: 1, project: string, drawn: string, kit: string, changes: Change[], stays: string[] }} List
 */
/**
 * One key of a change, and what the code has there; `is` says what is left to do. `by`: the code's tokens that stand for
 * one someone made.
 * @typedef {{ key: string, field: string, was: Held, now: Held, along?: Record<string, Held>, code?: Held, is: "open" | "there" | "both" | "lost", by?: string[] }} Judged
 */

export const LIST = 1;
/** Far more than a whole system changed by hand, and little enough to read at once. */
const MOST = 2_000_000;
/** What can come with a change. */
const WITH = ["width", "height", "strokeAlign", "strokeWeight", "fontFamily", "fontWeight", "fontSize", "lineHeight", "letterSpacing", "textCase", "underlineDistance", "underlineThickness", "distance from the left", "distance from the top"];
const AGAIN = "In the plugin's window in Figma, press Your changes, then Copy or Save as a file";

/** @param {unknown} v @param {number} [most] */
const words = (v, most = 100_000) => {
  if (typeof v !== "string" || v.length > most) throw new TypeError("no words");
  return v;
};
/** @param {unknown} v @param {number} [least] @param {number} [most] */
const number = (v, least = -1e6, most = 1e6) => {
  if (typeof v !== "number" || !(v >= least && v <= most)) throw new TypeError("no number");
  return v;
};
/** @template T @param {unknown} v @param {(v: unknown) => T} each @param {number} [most] */
const list = (v, each, most = 5000) => {
  if (!Array.isArray(v) || v.length > most) throw new TypeError("no list");
  return v.map((it) => each(it));
};
/** One value, made anew of what is known of it. @param {unknown} v @returns {One} */
function one(v) {
  if (v === null || typeof v === "boolean") return v;
  if (typeof v === "string") return words(v);
  if (typeof v === "number") return number(v);
  if (typeof v !== "object") throw new TypeError("no value");
  const it = /** @type {Record<string, unknown>} */ (v);
  if ("tie" in it) return { tie: words(it.tie, 500) };
  if ("gradient" in it) return { gradient: list(it.gradient, one, 100), way: list(it.way, (n) => number(n), 200) };
  if ("shadow" in it) return { shadow: words(it.shadow, 100), has: list(it.has, one, 20) };
  return { r: number(it.r, 0, 1), g: number(it.g, 0, 1), b: number(it.b, 0, 1), a: number(it.a, 0, 1) };
}
/** @param {unknown} v @returns {Held} */
const held = (v) => (Array.isArray(v) ? list(v, one, 100) : one(v));
/** @param {unknown} v @returns {Record<string, Held>} */
function beside(v) {
  if (typeof v !== "object" || v === null || Array.isArray(v) || Object.keys(v).some((f) => !WITH.includes(f))) throw new TypeError("not what comes with a change");
  return Object.fromEntries(Object.entries(v).map(([f, it]) => [f, held(it)]));
}

/**
 * The list in what a person copied or saved: the plugin puts it under the same in words.
 * @param {string} text @param {string} project the one the settings are for
 * @returns {List}
 */
export function readList(text, project) {
  if (text.length > MOST) throw new Error(`This file is too long for a list of changes. ${AGAIN}, and give that.`);
  // The last: a name in the words above it can say anything.
  const start = [...text.matchAll(/\{\s*"format"\s*:/g)].at(-1)?.index;
  if (start === undefined) throw new Error(`There are no changes from the plugin in this file. ${AGAIN}.`);
  try {
    const said = JSON.parse(text.slice(start, text.lastIndexOf("}") + 1));
    if (number(said.format) > LIST) throw new Error("These changes were written by a newer plugin. Bring the skill up to date, then try again.");
    const given = words(said.project, 200);
    if (given !== project) throw new Error(`These changes are for ${quoted(given)}, and the settings are for ${quoted(project)}. If that is one project under a new name, give the settings the old one until these are in the code, and draw it under the new one in a new file.`);
    return {
      format: LIST,
      project,
      drawn: words(said.drawn, 100),
      kit: words(said.kit, 100),
      changes: list(said.changes, (v) => {
        const c = /** @type {Record<string, unknown>} */ (v);
        const keys = list(c.keys, (k) => words(k, 500));
        if (!keys.length) throw new TypeError("nothing it is of");
        // One of theirs has a value, and no fields that the code could know.
        if (keys.some(isOwn) && c.field !== "") throw new TypeError("no field of one of theirs");
        return { keys, field: words(c.field, 100), was: held(c.was), now: held(c.now), ...("code" in c ? { code: held(c.code) } : {}), ...("along" in c ? { along: beside(c.along) } : {}) };
      }),
      stays: list(said.stays, (v) => words(v)),
    };
  } catch (e) {
    // Its own parser's words, and what a value isn't, say nothing to a person.
    if (e instanceof SyntaxError || e instanceof TypeError) throw new Error(`The changes in this file are cut short or were altered. ${AGAIN}, and give that as it is.`, { cause: e });
    throw e;
  }
}

/** What the code has of each change now: nothing of it yet, all of it, another value than the file was drawn with, or no such thing. @param {List} list @param {Kit} kit @returns {Judged[]} */
export function judge({ changes }, kit) {
  const there = factsOf(kit);
  const facts = withLooks(there, changes);
  // A token comes to what it was given in Figma: something else may have been kept as it was beside that.
  const given = new Map(changes.flatMap(({ keys, field, now }) => (field === "" ? keys.map((key) => /** @type {const} */ ([key, inTheme(field, now, themeOf(key))])) : [])));
  // As long as the code is as the file was drawn, what is tied to a token they made isn't there, whatever that comes to.
  /** @param {Held} code @param {Held} now @param {string} field @param {Held} [was] */
  const has = (code, now, field, was) => {
    const asDrawn = was !== undefined && same(code, was);
    return meets(code, now, (tie) => (isOwn(tie) && asDrawn ? undefined : comesTo(kit, tie, field, given))) || (!asDrawn && isUnseen(code) && isUnseen(now));
  };
  const judged = changes.flatMap((change) => change.keys.map((key) => {
    const { field } = change;
    const theme = themeOf(key);
    const [was, now] = [change.was, change.now].map((v) => inTheme(field, v, theme));
    const along = change.along && Object.fromEntries(Object.entries(change.along).map(([f, v]) => [f, inTheme(f, v, theme)]));
    const it = { key, field, was, now, ...(along ? { along } : {}) };
    if (isOwn(key)) return { ...it, is: /** @type {const} */ ("open") };
    const holds = facts.get(key)?.holds;
    if (field === NEW_LOOK) return { ...it, is: there.has(key) ? /** @type {const} */ ("there") : holds ? /** @type {const} */ ("open") : /** @type {const} */ ("lost") };
    if (field === "layer") return { ...it, is: holds ? /** @type {const} */ ("open") : /** @type {const} */ ("there") };
    if (!holds || !Object.hasOwn(holds, field)) return { ...it, is: /** @type {const} */ ("lost") };
    const code = holds[field];
    // Words in no style of the kit's are there once those of the code are in one that says the same of them.
    const style = field === "textStyle" && along && isTie(code) ? facts.get(code.tie)?.holds : undefined;
    const beside = style ?? holds;
    const all = Object.entries(along ?? {}).every(([f, v]) => !Object.hasOwn(beside, f) || has(beside[f], v, f));
    const met = Boolean(style) || has(code, now, field, was);
    // In a look the code doesn't have yet, nobody else gave it another.
    const alone = !there.has(key) || same(code, was) || (met && !style);
    return { ...it, code, is: met && all ? /** @type {const} */ ("there") : alone ? /** @type {const} */ ("open") : /** @type {const} */ ("both") };
  }));
  return ownFound(judged, kit, given);
}

/**
 * Whether the code has the tokens someone made: one of that name with that value, or, under any other name, one that all
 * that is tied to theirs is tied to by now.
 * @param {Judged[]} judged @param {Kit} kit @param {ReadonlyMap<string, Held>} given @returns {Judged[]}
 */
function ownFound(judged, kit, given) {
  /** @type {Map<string, Judged>} */
  const found = new Map();
  /** @param {Judged} it @returns {Judged} */
  const find = (it) => {
    if (!isOwn(it.key)) return it;
    const known = found.get(it.key);
    if (known) return known;
    // Those that lead to each other are nowhere.
    found.set(it.key, it);
    const value = comesTo(kit, it.key, "", given);
    const group = it.key.split("/")[1];
    const named = kit.variables.filter((t) => t.collection === group && isNamed(t, ownName(it.key)));
    const alike = value === undefined ? undefined : named.find((t) => same(comesTo(kit, t.key) ?? null, value));
    const uses = judged.filter((j) => tiesIn(j.now).includes(it.key)).map(find);
    const by = alike ? [alike.key] : uses.length && uses.every((u) => u.is === "there") ? uses.flatMap((u) => u.by ?? tiesIn(u.code ?? null)) : undefined;
    const is = by ? { ...it, is: /** @type {const} */ ("there"), by } : named.length ? { ...it, is: /** @type {const} */ ("both"), code: valueOf(named[0]) } : it;
    found.set(it.key, is);
    return is;
  };
  return judged.map(find);
}

/**
 * What became of the changes once the code was written: those it has, those it hasn't, and all else that is another now.
 * What came or went as a whole, a layer or a look or a text style, is one, under the field "layer".
 * @param {List} list @param {Kit} before @param {Kit} after
 * @returns {{ arrived: Judged[], waiting: Judged[], also: { key: string, field: string, was?: Held, now?: Held }[] }}
 */
export function compare(list, before, after) {
  const judged = judge(list, after);
  const [were, has] = [factsOf(before), factsOf(after)];
  const asked = new Set(judged.flatMap(({ key, field, along = {} }) => [field, ...Object.keys(along)].map((f) => `${key}\n${f}`)));
  for (const { key, field, now } of judged) if (field === "strokes" && isUnseen(now)) for (const f of LINE) asked.add(`${key}\n${f}`);
  // A look someone made is measured by the one it was made from, as the code has that by now, but for what they did to that itself.
  const arrived = list.changes.map((c) => ({ ...c, keys: c.keys.filter((k) => has.has(k)) }));
  const byNow = new Map([...were].map(([key, it]) => {
    const is = has.get(key) ?? it;
    const fields = [...new Set([it, is].flatMap(({ holds }) => Object.keys(holds)))].map((f) => /** @type {const} */ ([f, (asked.has(`${key}\n${f}`) ? it : is).holds[f]]));
    return [key, { ...is, holds: Object.fromEntries(fields.filter(([, v]) => v !== undefined)) }];
  }));
  const had = new Map([...withLooks(byNow, arrived), ...were]);
  for (const k of judged.flatMap((j) => j.by ?? [])) if (!had.has(k)) asked.add(`${k}\n`);
  // The text style that words are in by now, set as they are in Figma, came with them.
  for (const { field, is, code = null } of judged) if (field === "textStyle" && is === "there" && isTie(code) && !had.has(code.tie)) asked.add(`${code.tie}\nlayer`);
  const also = [...new Set([...had.keys(), ...has.keys()])].flatMap((key) => {
    const [a, b] = [had.get(key), has.get(key)];
    const it = a ?? b;
    const up = it?.at?.up;
    // It came or went with what it is in.
    if (up !== undefined && had.has(up) !== has.has(up)) return [];
    if ((!a || !b) && !("" in (it?.holds ?? {})) && !key.endsWith("/drawing")) return asked.has(`${key}\nlayer`) ? [] : [{ key, field: "layer", ...(a ? { was: "there" } : { now: "there" }) }];
    const fields = new Set([...Object.keys(a?.holds ?? {}), ...Object.keys(b?.holds ?? {})]);
    return [...fields].flatMap((field) => {
      const [was, now] = [a?.holds[field], b?.holds[field]];
      if (asked.has(`${key}\n${field}`) || (was !== undefined && now !== undefined && (same(was, now) || (/^order( of |$)/.test(field) && isSameOrder(was, now))))) return [];
      return [{ key, field, ...(was === undefined ? {} : { was }), ...(now === undefined ? {} : { now }) }];
    });
  });
  return { arrived: judged.filter((j) => j.is === "there"), waiting: judged.filter((j) => j.is !== "there"), also };
}

/** Whether a row has what it had in the same order, but for what came or went. @param {Held} was @param {Held} now */
function isSameOrder(was, now) {
  const [a, b] = [was, now].map((v) => String(v).split(", "));
  return a.filter((name) => b.includes(name)).join() === b.filter((name) => a.includes(name)).join();
}
