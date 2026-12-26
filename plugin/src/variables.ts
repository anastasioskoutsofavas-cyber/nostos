// The kit's tokens as Figma variables. They are all made first and given their values after, so that a link finds the
// variable it names whatever their order.
import { comesTo, isNamed, valueOf } from "../../skills/figma-design-system/scripts/facts.mjs";
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { byKey, keep, keyOf, mark, note } from "./keys.ts";
import { asKept, gone, heldIn, learn, same, settle, type Setting, type Walk } from "./settle.ts";

type Token = Kit["variables"][number];
export const COLLECTIONS = ["Colour light", "Colour dark", "Size and type"] as const;

const KINDS = { FLOAT: "a number", STRING: "words", COLOR: "a colour", BOOLEAN: "a true or false" };

/** The file's variables, by key, those that were a token's before it became another kind, and those someone made. */
export async function readVariables(walk: Walk) {
  const all = await figma.variables.getLocalVariablesAsync();
  const groups = new Map((await figma.variables.getLocalVariableCollectionsAsync()).map((c) => [c.id, c]));
  for (const v of all) walk.here.add(v.id);
  for (const [key, v] of byKey(all)) {
    walk.variables.set(key, v);
    walk.keys.set(v.id, key);
  }
  for (const v of all) if (!keyOf(v) && note(v, "was")) stoodFor(walk, v, note(v, "was"));
  for (const v of all) if (!walk.keys.has(v.id)) {
    const group = groups.get(v.variableCollectionId)!;
    let key = `own/${(keyOf(group) || group.name).replace(/\//g, "-")}/${v.name}`;
    while (walk.own.has(key)) key += "-";
    walk.own.set(key, v);
    walk.keys.set(v.id, key);
  }
  takeOver(walk);
}

/**
 * Finds which variables that someone made go on as the code's: a token that has none yet takes the one of its name and
 * kind that stands with ours, where there is only one. Figma puts a new one among those that come first, whatever it is:
 * so a size can stand with the colours, and a colour with the other theme's, which its value tells.
 */
function takeOver(walk: Walk) {
  for (const t of walk.kit.variables) {
    if (walk.variables.has(t.key)) continue;
    const other = t.key.replace(/^Colour (light|dark)\//, (_, theme) => `Colour ${theme === "light" ? "dark" : "light"}/`);
    const named = [...walk.own].filter(([key, v]) => {
      const group = COLLECTIONS.find((c) => key.startsWith(`own/${c}/`));
      return group && v.resolvedType === t.type && isNamed(t, v.name) && (t.type !== "COLOR" || group === t.collection);
    });
    if (named.length !== 1) continue;
    const [[key, v]] = named;
    const given = new Map([...walk.own].map(([k, it]) => [k, heldIn(walk, it)]));
    const [value, its, others] = [comesTo(walk.kit, key, "", given), ...[t.key, other].map((k) => comesTo(walk.kit, k))].map((it) => it ?? null);
    if (t.type === "COLOR" && !same(value, its) && same(value, others)) continue;
    walk.own.delete(key);
    walk.variables.set(t.key, v);
    walk.keys.set(v.id, t.key);
    walk.taken.set(v.id, { called: v.name, last: { "": valueOf(t), ...(v.description ? { description: aboutOf(t) } : {}) } });
  }
}

/** Makes a variable or a text style that someone made the code's. What it holds that isn't what the code gives it is theirs: that is noted first. */
export function takeAs(walk: Walk, thing: Variable | TextStyle, key: string, label: string) {
  const { called, last } = walk.taken.get(thing.id)!;
  walk.changes.push({ key, what: "change", says: `${label}: ${called}, which someone made, is the code's from now on` });
  if (!walk.write) return;
  mark(thing, key);
  keep(thing, "last", JSON.stringify(last));
}

/** Knows a variable by the token it was until that became another kind. What is tied to it is so from then: nobody tied it to a stranger. */
function stoodFor(walk: Walk, v: Variable, key: string) {
  walk.keys.set(v.id, key);
  walk.old.add(v.id);
}

export async function drawVariables(walk: Walk) {
  const collections = byKey(await figma.variables.getLocalVariableCollectionsAsync());
  const fresh = new Set<string>();
  for (const t of walk.kit.variables) {
    const v = walk.variables.get(t.key);
    if (v && walk.taken.has(v.id)) takeAs(walk, v, t.key, `${t.name} in ${t.collection}`);
  }
  const again = await clearNames(walk);
  for (const name of COLLECTIONS) {
    const tokens = walk.kit.variables.filter((v) => v.collection === name);
    let collection = collections.get(name);
    if (!collection && walk.write && tokens.length) {
      collection = figma.variables.createVariableCollection(name);
      mark(collection, name);
      collection.renameMode(collection.modes[0].modeId, "Value");
    }
    // Here too, for a file whose page someone deletes.
    if (collection && walk.write && !note(collection, "project")) keep(collection, "project", walk.kit.project);
    for (const t of tokens) {
      if (walk.variables.has(t.key)) continue;
      if (!again.kinds.has(t.key)) walk.changes.push({ key: t.key, what: "make", says: `${t.name} in ${name}` });
      if (!walk.write || !collection) continue;
      const v = figma.variables.createVariable(again.nameOf(t), collection, t.type);
      mark(v, t.key);
      walk.variables.set(t.key, v);
      walk.keys.set(v.id, t.key);
      fresh.add(t.key);
    }
  }
  for (const t of walk.kit.variables) {
    const v = walk.variables.get(t.key);
    if (v) await settle(walk, v, `${t.name} in ${t.collection}`, t.key, settingsOf(walk, t, v, again.nameOf(t)), fresh.has(t.key));
  }
  const known = new Set(walk.kit.variables.map((t) => t.key));
  for (const [key, v] of walk.variables) {
    if (!known.has(key)) gone(walk, key, `${v.name} in ${COLLECTIONS.find((c) => key.startsWith(`${c}/`)) ?? "the variables"}`, v);
  }
}

/**
 * Figma lets no two variables of a collection share a name, and none change its kind. So before any is made: one whose
 * kind changed steps aside, and the names that change all change at once, since two may change places. A name that a
 * person's variable has, or one the code no longer has, gets a "-" after it.
 */
async function clearNames(walk: Walk) {
  const kinds = new Set<string>();
  const theirs = new Map<string, Set<string>>();
  const tokens = new Map(walk.kit.variables.map((t) => [t.key, t]));
  const groups = new Map((await figma.variables.getLocalVariableCollectionsAsync()).map((c) => [c.id, keyOf(c)]));
  const groupOf = (v?: Variable) => groups.get(v?.variableCollectionId ?? "");
  const all = await figma.variables.getLocalVariablesAsync();
  const take = (v: Variable, name = v.name) => {
    const group = groupOf(v) ?? "";
    theirs.set(group, (theirs.get(group) ?? new Set()).add(name));
  };
  const free = (group: string, name: string) => {
    while (theirs.get(group)?.has(name)) name += "-";
    return name;
  };
  const kept: [Variable, Token][] = [];
  const aside: Variable[] = [];
  for (const v of all) {
    const key = walk.keys.get(v.id) ?? "";
    const t = walk.variables.get(key)?.id === v.id ? tokens.get(key) : undefined;
    const last = note(v, "last");
    if (!t) take(v);
    else if (v.resolvedType !== t.type) aside.push(v);
    // A name a person gave is theirs, and stays.
    else if (last && (JSON.parse(last).name ?? v.name) !== v.name && v.name !== t.name) take(v);
    else kept.push([v, t]);
  }
  for (const v of aside) {
    const t = tokens.get(keyOf(v))!;
    walk.changes.push({ key: t.key, what: "change", says: `${t.name} in ${t.collection} is now ${KINDS[t.type]}. The old one stays as "${v.name} (was ${KINDS[v.resolvedType as Token["type"]]})" until you delete it` });
    walk.unexplained.push({ layer: `${t.name} in ${t.collection}`, field: "kind", value: KINDS[v.resolvedType as Token["type"]], reason: `the code has ${KINDS[t.type]}` });
    kinds.add(t.key);
    walk.variables.delete(t.key);
    stoodFor(walk, v, t.key);
    if (!walk.write) continue;
    v.name = free(t.collection, `${v.name} (was ${KINDS[v.resolvedType as Token["type"]]})`);
    keep(v, "was", t.key);
    keep(v, "key", "");
    take(v);
  }
  const nameOf = (t: Token) => free(groupOf(walk.variables.get(t.key)) || t.collection, t.name);
  const moving = kept.filter(([v, t]) => v.name !== nameOf(t));
  for (const [v, t] of moving) if (!walk.taken.has(v.id)) walk.changes.push({ key: t.key, what: "change", says: `${t.name} in ${t.collection}: name goes from ${v.name} to ${nameOf(t)}` });
  if (walk.write) {
    // With nothing in between, so that a stop never leaves one halfway.
    moving.forEach(([v], i) => void (v.name = `moving ${i} ${v.id.replace(/\W/g, " ")}`));
    for (const [v, t] of moving) {
      v.name = nameOf(t);
      learn(v, "name", v.name);
    }
  }
  return { kinds, nameOf };
}

/** What is written about a token. */
const aboutOf = (t: Token) => asKept([t.about, `In code: ${t.code}`].filter(Boolean).join("\n"));

function settingsOf(walk: Walk, t: Token, v: Variable, name: string): Setting[] {
  const mode = Object.keys(v.valuesByMode)[0];
  const link = typeof t.value === "object" && "link" in t.value ? t.value.link : null;
  const css = t.css ? `var(${t.css})` : "";
  const about = aboutOf(t);
  const settings: Setting[] = [
    {
      field: "",
      want: valueOf(t),
      now: () => heldIn(walk, v),
      set: () => v.setValueForMode(mode, link ? figma.variables.createVariableAlias(walk.variables.get(link)!) : (t.value as VariableValue)),
    },
    { field: "description", want: about, now: () => v.description, set: () => void (v.description = about), says: "is new", aside: true },
    { field: "nameInCode", aside: true, want: css, now: () => v.codeSyntax.WEB ?? "", set: () => (css ? v.setVariableCodeSyntax("WEB", css) : v.removeVariableCodeSyntax("WEB")) },
  ];
  // It says which group a token is in, so it can change with its neighbours. A person's own name for it stays.
  settings.push({ field: "name", aside: true, want: name, theirs: true, now: () => v.name, set: () => void (v.name = name) });
  // Figma offers a true or false everywhere, and nothing else can be asked of it.
  if (t.type !== "BOOLEAN") {
    const places = [...t.scopes].sort().join(", ");
    settings.push({ field: "places", aside: true, want: places, now: () => [...v.scopes].sort().join(", "), set: () => void (v.scopes = t.scopes as VariableScope[]), says: "is offered in other places" });
  }
  return settings;
}
