// What someone changed in the file, as a list to take back to the code: the same changes a plan says stay, with their
// values. The plugin sends it nowhere: a person copies it or saves it.
import type { Change as Listed, List } from "../../skills/figma-design-system/scripts/changes.mjs";
import { comesTo, factsOf, isNamed, namesIn, withLooks } from "../../skills/figma-design-system/scripts/facts.mjs";
import { changeSaid, DELETED, forBoth, inALine, inTheme, listed, NEW_LOOK, ownName, quoted, retied, same, say, themeOf, tiesIn, toldOf, type Held } from "../../skills/figma-design-system/scripts/held.mjs";
import { lookName } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { walkOver } from "./draw.ts";
import { note, noted } from "./keys.ts";
import { drawLook } from "./layers.ts";
import { ownLooks } from "./looks.ts";
import { reaches } from "./properties.ts";
import { reached } from "./sections.ts";
import { had, heldIn, type Change, type Walk } from "./settle.ts";
import { COLLECTIONS } from "./variables.ts";

/** A change as it is handed over: with numbers as long as anyone needs, where Figma's have seventeen digits, and without the plugin's own marks on a tie. */
const plainly = <T>(v: T): T => JSON.parse(JSON.stringify(v, (field, n) => (typeof n === "number" ? Math.round(n * 1e5) / 1e5 : field === "old" ? undefined : n)));

/** Puts the kit's names of properties in the place of Figma's numbers, in a key and in a field. */
function wordsFor({ tops, called }: Walk) {
  const names = new Map([...tops.values()].flatMap((n) => (n.type === "COMPONENT_SET" ? noted(n, "property/").map((name) => [note(n, `property/${name}`), name] as const) : [])));
  for (const [property, number] of called) names.set(number, property.slice(property.indexOf("/") + 1));
  const inWords = (words: string) => words.replace(/(?<=^|[/ ])\d+:\d+(?=\/|$)/g, (n) => names.get(n) ?? n);
  return { key: inWords, field: (field: string) => inWords(field).replace(/^property (?=.)/, "set ") };
}

/**
 * The tokens someone made that are for the code, by their key in the file: those that something of the code's is tied to,
 * and those that stand with the code's own. In the list each is where the code would have it: a colour in the themes it is
 * used in, or, where nothing says which, in all of them; anything else with the sizes. Two of one name are told apart.
 */
function madeIn(walk: Walk, theirs: readonly { key: string; now: Held }[]) {
  const { kit, own } = walk;
  const used = new Map<string, Set<string>>();
  /** Those one of theirs is tied to are used where it is. */
  const use = (v: Held, themes: readonly string[]) => {
    for (const tie of tiesIn(v)) if (own.has(tie)) {
      const known = used.get(tie);
      const all = new Set([...(known ?? []), ...themes]);
      if (known?.size === all.size) continue;
      used.set(tie, all);
      use(heldIn(walk, own.get(tie)!), [...all]);
    }
  };
  for (const { key, now } of theirs) use(now, [themeOf(key) ?? []].flat());
  const given = new Map([...own].map(([key, v]) => [key, heldIn(walk, v)]));
  for (const [key, v] of own) {
    const now = given.get(key)!;
    const value = comesTo(kit, key, "", given) ?? null;
    const isThere = walk.met.has(key) || note(v, "done") === JSON.stringify(now) || kit.variables.some((t) => t.type === v.resolvedType && isNamed(t, v.name) && same(comesTo(kit, t.key) ?? null, value));
    if (!used.has(key) && !isThere && COLLECTIONS.some((c) => key.startsWith(`own/${c}/`))) use({ tie: key }, [themeOf(key) ?? []].flat());
  }
  const names = new Map<string, string[]>();
  for (const [key, v] of own) if (used.has(key)) {
    const themes = kit.themes.map((t) => t.toLowerCase());
    const its = themes.filter((t) => used.get(key)!.has(t));
    const groups = v.resolvedType === "COLOR" ? (its.length ? its : themes).map((t) => `Colour ${t}`) : ["Size and type"];
    let name = v.name.slice(0, LONGEST);
    while ([...names.values()].flat().some((k) => groups.some((c) => k === `own/${c}/${name}`))) name += "-";
    names.set(key, groups.map((c) => `own/${c}/${name}`));
  }
  /** What is tied to one of them, by its key in the list: the one of the theme that thing is in. */
  const inList = (v: Held, theme?: string) => retied(v, (tie) => names.get(tie)?.find((k, _, all) => all.length < 2 || themeOf(k) === theme) ?? names.get(tie)?.[0] ?? (tie.startsWith("own/style/") ? tie.slice(0, LONGEST) : tie));
  return { made: [...names].flatMap(([key, keys]) => keys.map((k) => ({ key: k, now: inList(given.get(key)!, themeOf(k)) }))), inList };
}
/** As much of a name as the list takes: Figma has no end to them. */
const LONGEST = 200;

/**
 * The looks someone made of the code's, each as a change of its own, and what they did in it: a plan of it as the look it
 * was made from, which it is until the code has it. Any other is only named, and so is a property they gave every look.
 */
async function looksIn(walk: Walk) {
  const [changes, added, stays]: [Change[], Walk["added"], string[]] = [[], [], []];
  for (const c of walk.kit.components) {
    const set = walk.tops.get(c.key) as ComponentSetNode | undefined;
    if (!set) continue;
    const every = Object.keys(walk.theirs.get(c.key) ?? {});
    if (every.length) stays.push(`${c.name}: its looks have ${every.length > 1 ? "properties" : "a property"} of yours, ${listed(every)}`);
    for (const { node, key, from } of ownLooks(walk, c, set)) {
      const label = `${c.name}, ${walk.names.get(node.id) ?? node.name}`;
      if (!from || walk.looks.has(key) || key.length > c.key.length + LONGEST) {
        stays.push(`${label} was added by hand`);
        continue;
      }
      changes.push({ key, what: "yours", says: `${label} is new`, value: { field: NEW_LOOK, was: null, now: `${c.key}/${lookName(from.look)}` } });
      // By what they gave the tokens too, but with nothing of what stays in the code's own looks.
      const its: Walk = { ...walk, changes: walk.changes.slice(), added: [], unexplained: [], plain: [], yours: new Set() };
      await drawLook(its, node, from.tree, { parent: set, index: 0, key, label }, true);
      changes.push(...its.changes.slice(walk.changes.length));
      added.push(...its.added);
      for (const { node: text, label: its } of reached(from.tree, node, (l) => l.kind === "text", label)) {
        const { property } = had(text);
        if (typeof property === "string" && !reaches(text)) stays.push(`${its} says "${(text as TextNode).characters}" by itself, and no longer by the property ${property}`);
      }
    }
  }
  return { changes, added, stays };
}

/** What someone changed that stays: what the code has a place for, with its values, and what only Figma has, in words. */
export async function yoursOf(kit: Kit): Promise<List> {
  const walk = await walkOver(kit, false);
  const looks = await looksIn(walk);
  const facts = withLooks(factsOf(kit), looks.changes.flatMap(({ key, value }) => (value ? [{ ...value, keys: [key] }] : [])));
  const words = wordsFor(walk);
  const theirs: { key: string; field: string; value: NonNullable<Change["value"]> }[] = [];
  const stays = looks.stays;
  const own = new Set(looks.changes);
  for (const change of [...walk.changes, ...looks.changes]) {
    const { what, key: at, says, value } = change;
    if (what === "by hand") stays.push(own.has(change) ? says : `${says}, which the next Draw puts back`);
    if (what !== "yours") continue;
    const [key, field] = [words.key(at), words.field(value?.field ?? "")];
    const [fact, theme] = [facts.get(key), themeOf(key)];
    const isWhole = field === "layer" || field === NEW_LOOK;
    const has = isWhole || (fact && field in fact.holds);
    const ties = tiesIn(value?.now ?? null);
    const slip = Boolean(fact?.at) && ties.some((t) => /^Colour (light|dark)\//.exec(t)?.[1] === (theme === "light" ? "dark" : "light"));
    if (!value || !fact || !has || slip || ties.includes(DELETED)) stays.push(slip ? `${says}, which is most likely a slip` : says);
    else theirs.push({ key, field, value });
  }
  const once = new Map<string, Listed>();
  const { made, inList } = madeIn(walk, theirs.flatMap(({ key, value }) => [value.now, ...Object.values(value.along ?? {})].map((now) => ({ key, now }))));
  const add = (alike: string, key: string, change: Omit<Listed, "keys">) => {
    const its = plainly(change);
    const id = JSON.stringify([alike, its]);
    const known = once.get(id);
    if (!known) once.set(id, { keys: [key], ...its });
    // An icon can be made of several pieces.
    else if (!known.keys.includes(key)) known.keys.push(key);
  };
  for (const { key, now } of made) add(ownName(key), key, { field: "", was: null, now: forBoth("", now, themeOf(key)) });
  for (const { key, field, value } of theirs) {
    const [fact, theme] = [facts.get(key)!, themeOf(key)];
    const alike = (v: Held, f = field) => forBoth(f, inList(v, theme), theme);
    // Two looks that someone made of the same one are two.
    add(field === NEW_LOOK ? forBoth(field, key, theme) as string : fact.alike, key, {
      field,
      // What the file was given can be the nearest that Figma has to what the code says.
      was: alike(value.code === undefined && field in fact.holds ? fact.holds[field] : value.was),
      now: alike(value.now),
      ...(value.code === undefined ? {} : { code: alike(value.code) }),
      ...(value.along ? { along: Object.fromEntries(Object.entries(value.along).map(([f, v]) => [f, alike(v, f)])) } : {}),
    });
  }
  for (const { key, label } of [...walk.added, ...looks.added]) if (facts.has(words.key(key))) stays.push(`${label} was added by hand`);
  const stamp = walk.tops.get("stamp") as TextNode | undefined;
  return {
    format: 1,
    project: kit.project,
    // A file that was drawn before the page kept it says it in its stamp.
    drawn: (walk.page && note(walk.page, "commit")) || (/, commit ([^\s,]+)/.exec(stamp?.characters ?? "")?.[1] ?? ""),
    kit: kit.commit,
    changes: [...once.values()],
    stays: stays.map((s) => inALine(s, 400)),
  };
}

/** Each change as a person reads it, once. What they called something themselves is in quotes: it is a name, whatever it says. */
export function linesOf({ changes }: List, kit: Kit) {
  const facts = factsOf(kit);
  const nameOf = namesIn(withLooks(facts, changes, quoted));
  return changes.map((change) => {
    const { keys, field, code } = change;
    const theme = themeOf(keys[0]);
    const value = (f: string, v: Held) => toldOf(f, inTheme(f, v, theme), (key) => (facts.has(key) ? say({ tie: key }, theme) : undefined), theme);
    // Where there are two themes, it has to be said which is meant.
    const colours = kit.themes.length > 1 ? keys.flatMap((k) => /^(?:own\/)?Colour (light|dark)\//.exec(k)?.[1] ?? []) : [];
    return `${nameOf(keys) ?? quoted(ownName(keys[0]))}${colours.length ? ` in ${listed(colours)}` : ""}${changeSaid(change, value)}${code === undefined ? "" : `, and the code has ${value(field, code)} by now`}`;
  });
}

/** The list as it is handed over: in words for the person, then as the skill's script reads it. */
export const textOf = (list: List, kit: Kit) =>
  [
    `Changes made in Figma to ${list.project}, for its code to take. The figma-design-system skill says each in the code's own names, and writes nothing before you say yes.`,
    linesOf(list, kit).map((l) => `- ${l}`).join("\n") || "Nothing was changed that the code has a place for.",
    ...(list.stays.length ? [`Only Figma has these:\n${list.stays.map((l) => `- ${quoted(l, 400)}`).join("\n")}`] : []),
    JSON.stringify(list),
  ].join("\n\n") + "\n";
