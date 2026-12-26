// A part's looks: found by their keys, and named so that Figma can read them. It reads a part only when all its looks give
// the same properties, and no two are called the same.
import { lookName, type Component, type Look } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { isAlike } from "../../skills/figma-design-system/scripts/held.mjs";
import { isItself, keep, keyOf, UNPLACED } from "./keys.ts";
import type { Walk } from "./settle.ts";

type Set = ComponentSetNode;
const looksOf = (set: Set) => set.children as readonly ComponentNode[];

/**
 * The look of a part that has a key. A double says another's id: once the one it was made from is deleted it is that look
 * only if it still has its name, or if the whole part says another's, as one pasted from another file does.
 */
export function withKey(set: Set, key: string): ComponentNode | undefined {
  const all = looksOf(set).filter((v) => keyOf(v) === key);
  const is = Object.entries(read(key.slice(keyOf(set).length + 1)) ?? {});
  const named = (v: ComponentNode) => is.every(([p, value]) => read(v.name)?.[p] === value);
  return all.find(isItself) ?? all.find((v) => named(v) || !isItself(set));
}

/** A look of a part, by the key the kit gives it: the one that has it, or in a plan the one that is to go on under it. */
export const lookIn = (walk: Walk, set: Set, key: string): ComponentNode | undefined => walk.went.get(key) ?? withKey(set, key);

/** Whether a look of a part is one the code had, and has no more. */
const isDropped = (walk: Walk, part: string, set: Set, n: ComponentNode) => keyOf(n).startsWith(`${part}/`) && !walk.looks.has(keyOf(n)) && withKey(set, keyOf(n))?.id === n.id;

/** A look of someone's own: what the code would call it, and the look of the code's that it is of, where there is one. */
export interface OwnLook { node: ComponentNode; key: string; from?: Component["variants"][number] }
/**
 * The looks of a part that someone made. A double of one of the code's is of that, in the theme its name says: whoever
 * makes one for the dark theme doubles the light one. A property that they gave every look goes without saying.
 */
export function ownLooks(walk: Walk, c: Component, set: Set): OwnLook[] {
  const codes = new Set(c.variants.map((v) => lookIn(walk, set, `${c.key}/${lookName(v.look)}`)?.id));
  const every = walk.theirs.get(c.key) ?? {};
  return looksOf(set).filter((n) => !codes.has(n.id) && !isDropped(walk, c.key, set, n)).map((node) => {
    const says = read(walk.names.get(node.id) ?? node.name) ?? {};
    const was = keyOf(node);
    const of = read((walk.renamed.get(was) ?? was).slice(c.key.length + 1));
    const from = was.startsWith(`${c.key}/`) && of ? c.variants.find(({ look }) => Object.entries(look).every(([p, v]) => v === (p === "Theme" ? says[p] : of[p]))) : undefined;
    return { node, key: `${c.key}/${lookName(Object.fromEntries(Object.entries(says).filter(([p, v]) => every[p] !== v)))}`, ...(from ? { from } : {}) };
  });
}

/** The key of the look that a copy shows, or the one it would have for one of someone's own. None for a part of theirs. */
export function keyShown(walk: Walk, look: ComponentNode): string | null {
  const set = look.parent?.type === "COMPONENT_SET" ? look.parent : null;
  // One that was deleted, by itself or with all of its part, is still known by its key.
  if (!set || set.removed || !set.parent) return keyOf(look) || null;
  if (walk.tops.get(keyOf(set))?.id !== set.id) return null;
  const c = walk.kit.components.find((p) => p.key === keyOf(set));
  const goesOn = [...walk.went].find(([, w]) => w.id === look.id)?.[0];
  if (goesOn || !c || (isItself(look) && walk.looks.has(keyOf(look)))) return goesOn ?? keyOf(look);
  return ownLooks(walk, c, set).find(({ node }) => node.id === look.id)?.key ?? keyOf(look);
}

/**
 * A look that is outside its set, after a stop or by hand. Figma then calls it by its part and its values, as in
 * Chip/Light/Step. One that a person gave another name is theirs: a double they made of it, when it was deleted, is no
 * reason to take that.
 */
export function strayLook(walk: Walk, key: string, name: string): ComponentNode | undefined {
  const n = walk.tops.get(key);
  const values = name.split(", ").map((p) => p.split("=")[1]).join("/");
  return n?.type === "COMPONENT" && (n.name === name || n.name.endsWith(`/${values}`)) ? n : undefined;
}

/** What a look's name says, property by property. None when it isn't a look's name. */
function read(name: string): Look | null {
  const parts = name.split(", ").map((p) => p.split("="));
  return parts.every((p) => p.length === 2) ? Object.fromEntries(parts) : null;
}
const propertiesOf = (look: Look | null) => (look ? Object.keys(look).sort().join() : null);

/** Figma gives nothing about a part whose looks don't all give the same properties, or with two of one name, which a look made twice by hand can leave. */
export function readable(walk: Walk) {
  for (const c of walk.kit.components) {
    const looks = (walk.tops.get(c.key) as Set | undefined)?.children ?? [];
    const given = looks.map((v) => propertiesOf(read(v.name)));
    const often = (p: string | null) => (p === null ? 0 : given.filter((g) => g === p).length);
    // What most of them give is right, and in a part of one look what the code gives.
    const usual = given.reduce((a, b) => (often(b) > often(a) ? b : a), propertiesOf(c.variants[0].look));
    const odd = looks.find((_, i) => given[i] !== usual && new Set(given).size > 1) ?? looks.find((_, i) => given[i] === null);
    if (odd) {
      const was = keyOf(odd).slice(c.key.length + 1);
      const like = looks.find((_, i) => given[i] === usual)?.name ?? lookName(c.variants[0].look);
      throw new Error(`${c.name} has a look named ${odd.name}, and Figma can't read such a part. Call it ${was && was !== odd.name ? `${was}, as it was` : `something like ${like}`}, and choose the kit again. Nothing was drawn.`);
    }
    const names = looks.map((v) => v.name);
    const twice = names.find((n, i) => names.indexOf(n) !== i);
    if (twice) throw new Error(`${c.name} has two looks with the same name, ${twice}, and Figma can't read such a part. Take one out, or give it another name, and choose the kit again. Nothing was drawn.`);
  }
}

/**
 * When the code gives a part's looks one property more, or one fewer, those that are there go on as the ones they are most
 * like, and their copies with them. The rest, a person's own too, get names that fit. So does one that a person gave the
 * name the code gives it later. One that they made themselves goes on as the code's new one of its name. It is all worked
 * out for every part before anything is written.
 */
export function renameLooks(walk: Walk) {
  const all = walk.kit.components.flatMap((c) => {
    const set = walk.tops.get(c.key) as Set | undefined;
    return set?.children.length ? [{ c, set, ...newNames(walk, c, set) }] : [];
  });
  for (const { c, set, went, names, taken } of all) {
    for (const [n, to] of names) {
      const as = taken.get(n);
      if (as) walk.changes.push({ key: `${c.key}/${as}`, what: "change", says: `${c.name}, ${as}: ${n.name}, which someone made, is the code's from now on` });
      if (as || n.name === to) continue;
      walk.changes.push({ key: `${c.key}/${to}`, what: "change", says: `${c.name}, ${n.name} is called ${to} now` });
      walk.unexplained.push({ layer: `${c.name}, ${n.name}`, field: "name", value: n.name, reason: `with the code's looks it is ${to}` });
    }
    for (const [key, n] of went) {
      const was = keyOf(n);
      const rekey = (look: ComponentNode) => {
        for (const l of [look, ...look.findAll()]) if (l === look || keyOf(l).startsWith(`${was}/`)) {
          keep(l, "key", key + keyOf(l).slice(was.length));
          if (taken.has(look)) keep(l, "id", l.id);
        }
      };
      if (taken.has(n)) {
        // What it was made from keeps its own, and it gets its place among the code's.
        if (!walk.write) walk.went.set(key, n);
        else {
          rekey(n);
          keep(n, "at", UNPLACED);
        }
        continue;
      }
      const [from, to] = [was, key].map((k) => `${c.key}/name/${k.slice(c.key.length + 1)}`);
      const label = walk.tops.get(from);
      if (label && !walk.tops.has(to)) {
        walk.tops.delete(from);
        walk.tops.set(to, label);
        if (walk.write) keep(label, "key", to);
      }
      walk.renamed.set(was, key);
      if (!walk.write) walk.went.set(key, n);
      // With those that someone made of it, which are of it still.
      else for (const look of looksOf(set)) if (keyOf(look) === was && !taken.has(look)) rekey(look);
    }
    // With nothing in between, so that a stop never leaves some with the old properties and some with the new.
    for (const [n, to] of names) if (walk.write) n.name = to; else walk.names.set(n.id, to);
  }
}

/** What a look is called in the file: as the code has it, and with the properties a person gave every look of its part. */
export const nameOf = (walk: Walk, part: string, look: Look) => lookName({ ...look, ...walk.theirs.get(part) });

/** Which looks of a part go on under another key, those among them that someone made, and the names that change. */
function newNames(walk: Walk, c: Component, set: Set) {
  const here = looksOf(set);
  const lookOf = (n: ComponentNode) => read(keyOf(n).slice(c.key.length + 1)) ?? {};
  const props = Object.keys(c.variants[0].look);
  // All the looks give the same properties by now. Those the code never had are a person's.
  const code = new Set([...props, ...here.flatMap((n) => Object.keys(lookOf(n)))]);
  const theirs = Object.fromEntries(Object.entries(read((here.find(isItself) ?? here[0]).name)!).filter(([p]) => !code.has(p)));
  walk.theirs.set(c.key, theirs);
  const all = [...props, ...Object.keys(theirs)];
  const fits = (n: ComponentNode) => propertiesOf(read(n.name)) === [...all].sort().join();

  const looks = c.variants.map(({ look, size }) => ({ look, size, name: nameOf(walk, c.key, look), key: `${c.key}/${lookName(look)}` }));
  const there = new Map(looks.map((l) => [l.key, lookIn(walk, set, l.key)]));
  const others = here.filter((n) => ![...there.values()].includes(n));
  const dropped = others.filter((n) => isDropped(walk, c.key, set, n));

  const pairs = looks.filter((l) => !there.get(l.key)).flatMap((l) => dropped.flatMap((n) => {
    const was = lookOf(n);
    const same = n.name === l.name;
    if (!same && (propertiesOf(was) === propertiesOf(l.look) || props.some((p) => p in was && was[p] !== l.look[p]))) return [];
    const alike = Object.values(l.look).filter((v) => Object.values(was).includes(v)).length;
    return [{ l, n, alike: same ? Infinity : alike, apart: Math.abs(n.width - l.size.width) + Math.abs(n.height - l.size.height) }];
  }));
  pairs.sort((a, b) => (a.alike === b.alike ? 0 : b.alike - a.alike) || a.apart - b.apart);
  const went = new Map<string, ComponentNode>();
  for (const { l, n } of pairs) if (!went.has(l.key) && ![...went.values()].includes(n)) went.set(l.key, n);

  // The rest, each with all the properties by now. What it doesn't say itself, it has from the look it is a double of, or
  // else from another that went on.
  const fitted = new Map(others.map((n) => {
    if (fits(n)) return [n, n.name];
    const says = read(n.name)!;
    const like = [...went].find(([, w]) => keyOf(w) === keyOf(n))?.[0] ?? [...went.keys()][0];
    const { look } = looks.find((l) => l.key === like) ?? looks[0];
    return [n, lookName(Object.fromEntries(all.map((p) => [p, says[p] ?? look[p]])))];
  }));
  // One that someone made goes on as the code's new one if its name says the same, however it is written, and no other's does.
  const taken = new Map<ComponentNode, string>();
  for (const l of looks) {
    if (there.get(l.key) || went.has(l.key)) continue;
    const named = others.filter((n) => !dropped.includes(n) && !taken.has(n) && keyOf(n).startsWith(`${c.key}/`) && isNamedAs(fitted.get(n)!, l.name));
    const n = named.find((o) => fitted.get(o) === l.name) ?? (named.length === 1 ? named[0] : undefined);
    if (!n) continue;
    went.set(l.key, n);
    taken.set(n, lookName(l.look));
  }

  const names = new Map<ComponentNode, string>();
  for (const l of looks) {
    const n = went.get(l.key) ?? there.get(l.key);
    if (n && (went.has(l.key) || !fits(n))) names.set(n, lookName({ ...l.look, ...theirsIn(n, theirs) }));
  }
  // A look that is made, or goes on under a new name, can't have one that is taken.
  const used = new Set([...looks.flatMap((l) => (there.get(l.key) || went.has(l.key) ? [] : l.name)), ...names.values()]);
  const clash = here.find((n) => !names.has(n) && used.has(n.name));
  if (clash) throw new Error(`${c.name} has a look named ${clash.name} already, and the code has a new one of that name. Give yours another name, or take it out, and choose the kit again. Nothing was drawn.`);
  for (const n of here) used.add(names.get(n) ?? n.name);
  for (const n of others) {
    if (names.has(n) || fits(n)) continue;
    let name = fitted.get(n)!;
    // What it said of a property that went tells it from one that has its name.
    const lost = Object.entries(read(n.name)!).filter(([p]) => !all.includes(p)).map(([, value]) => value);
    if (used.has(name) && lost.length) name = name.replace(/^[^,]*/, (first) => `${first} (was ${lost.join(" ")})`);
    while (used.has(name)) name += "-";
    used.add(name);
    names.set(n, name);
  }
  return { went, names, taken };
}
/** Whether the name of a look says the same as another, property by property, however its values are written. */
function isNamedAs(name: string, other: string) {
  const [is, as] = [name, other].map(read);
  return is !== null && as !== null && propertiesOf(is) === propertiesOf(as) && Object.entries(as).every(([p, v]) => isAlike(is[p], v));
}

/** The values a look has for the properties a person gave them all. */
function theirsIn(n: ComponentNode, theirs: Look) {
  const says = read(n.name) ?? {};
  return Object.fromEntries(Object.keys(theirs).map((p) => [p, says[p] ?? theirs[p]]));
}
