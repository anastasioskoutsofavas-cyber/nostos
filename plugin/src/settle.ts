// Everything the plugin draws is a list of settings: what a field should hold, what it holds now, and how to write it.
// Drawing, planning and checking all go through the same lists, so none can know of a field the others don't.
import type { Kit, Value } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { comesTo, styleHolds } from "../../skills/figma-design-system/scripts/facts.mjs";
import { DELETED, isMany, isOld, isOwn, isTie, isUnseen, meets, same, themeOf, tiesIn, told, wordFor, type Held, type One } from "../../skills/figma-design-system/scripts/held.mjs";
import { keep, keyOf, note, type Thing } from "./keys.ts";

export { isOld, same, say, type Held, type One } from "../../skills/figma-design-system/scripts/held.mjs";

export interface Setting {
  field: string;
  /** What a person calls it, where that isn't the field: a property has the name the kit gives it. */
  called?: string;
  want: Held;
  now: () => Held | Promise<Held>;
  set: () => void | Promise<unknown>;
  /** Why a plain value is plain. */
  why?: string;
  /** The values one by one, where it holds several, for Check to count and explain. */
  each?: { value: Held; why?: string }[];
  /** The person's to change: their value stays, and nothing is said of it. */
  theirs?: boolean;
  /**
   * Known only while drawing, and whether it is someone's then: a copy can't be asked for its words while the look it
   * shows is out of its part.
   */
  late?: (now: Held) => boolean;
  /** Whether a part can't be drawn with what someone made of it. Then the code's is put back, which is said. */
  needed?: (now: Held) => boolean;
  /** The fields of the same thing that this one hangs on. As long as one of them is someone's own, nothing is asked of this. */
  on?: readonly string[];
  /** What it was given, where that is always the same: it needs no note then. */
  always?: Held;
  /** What was given last, where it was noted under other fields then: the four corners as one, or one by one. */
  before?: (last: Record<string, Held>) => Held | undefined;
  /** What is noted as given, where that is more than what is there to compare. */
  notes?: Held;
  /** Said in place of the two values, when they are too long to read. */
  says?: string;
  /** What else that does in the file. */
  and?: string;
  /** Figma changed it, not a person. */
  figmas?: boolean;
  /** Only written beside a value: when the code changes it, that goes without saying where something else of the thing is said. */
  aside?: boolean;
  /** What it goes with, and what all that goes with that is called: a change in the code is said once, there. */
  goes?: { key: string; label: string };
  /** What was given last, as the code has made it since, where the code changes what is there to compare. */
  since?: (last: Held, now: Held) => Held;
  /** How far a number may be off and still be the one given: Figma may put a layer on a whole pixel. */
  within?: number;
  /** What else someone gave with a change, where the kit has nothing to compare that with: how wide a new line is. */
  along?: (now: Held) => Record<string, Held>;
}

export interface Change {
  key: string;
  /** What someone changed is "yours" where it stays, and "by hand" where the code's value goes over it. */
  what: "make" | "change" | "by hand" | "yours" | "gone";
  says: string;
  aside?: boolean;
  /** Of what is someone's: the field, what it was given, what it has, the code's by now where that is another, and what came with it. */
  value?: { field: string; was: Held; now: Held; code?: Held; along?: Record<string, Held> };
}

export interface Found {
  layer: string;
  field: string;
  value: string;
  reason: string;
}

/** Whether there is anything to do: what is gone from the code, or is someone's own, stays as it is. */
export const isToDo = (changes: readonly Pick<Change, "what">[]) => changes.some(({ what }) => what !== "gone" && what !== "yours");

/** One pass over the kit and the file: with `write` it draws; without, it only says what it would do. */
export interface Walk {
  kit: Kit;
  write: boolean;
  /** Whether the code's values go over what someone changed, as they ask for it. */
  back: boolean;
  /**
   * What someone changed and stays as it is, by its thing and its field. It is found in the plan, before anything is
   * written: drawing one thing can move another, which is nobody's doing.
   */
  yours: Set<string>;
  /**
   * What is to be done at once when a look of a part is given something, by its id, as the plan found it. A variable it is
   * tied to wins over a number someone gave a copy of it, which is given that again.
   */
  again: Map<string, (() => void)[]>;
  /** After a Draw: what isn't as it was given is Figma's doing, not a person's, and is noted as it is. */
  closing: boolean;
  tell: (text: string) => void;
  changes: Change[];
  /** Every value met, for Check: tied, plain with its reason, and those that aren't as the kit has them. */
  tied: number;
  plain: Found[];
  unexplained: Found[];
  /** The layers a person added, by the key of what they are in. */
  added: { key: string; label: string }[];
  variables: Map<string, Variable>;
  styles: Map<string, TextStyle>;
  /** Keys of the file's variables and styles, by Figma's id: the kit's own, and "own/" with its name for one that someone made. */
  keys: Map<string, string>;
  /** The variables someone made, by that key. */
  own: Map<string, Variable>;
  /** Of those, the ones the code has a token of its own for by now: something was tied to one, and goes to the code's. */
  met: Set<string>;
  /** Variables and text styles someone made that go on as the code's new ones of their name, by id, each with what the code gives it. */
  taken: Map<string, { called: string; last: Record<string, Held> }>;
  /** The ids of variables whose token has become another kind: what is still tied to one is so since it was the token's. */
  old: Set<string>;
  /** The ids of all the file's own variables and text styles, a person's too, as the walk found them. */
  here: Set<string>;
  /** What is on the page, by key: sections, sets, labels, examples. */
  tops: Map<string, SceneNode>;
  /** The keys of the parts' looks. */
  looks: Set<string>;
  /** In a plan, looks that are to go on under another key, by that key. */
  went: Map<string, ComponentNode>;
  /** The keys of those looks by now, by the keys they had: what was noted before says those. */
  renamed: Map<string, string>;
  /**
   * While a look is walked over whose layers still have the keys of another: those, and what they would be. In a plan that
   * is one that goes on as another. One that someone made is walked over as the look it was made from, and is `alone`: the
   * code gives it nothing by itself.
   */
  as?: { from: string; to: string; alone?: boolean };
  /** In a plan, what looks are to be called that have another name, by their ids. */
  names: Map<string, string>;
  /** The properties a person gave every look of a part, by its key, each with a value. */
  theirs: Map<string, Record<string, string>>;
  /** In a plan, the numbers of properties that are to be called something else, by their part and that name. */
  called: Map<string, string>;
  /** The ids of the layers and properties made in this pass: what they lacked until then is nobody's doing. */
  made: Set<string>;
  /** The ids of the layers found out of their place, which was said where they belong. */
  away: Set<string>;
  /** In a Draw, the fields the code has something to say of, by the id of their thing. */
  asked: Map<string, { thing: Thing; fields: Set<string> }>;
  /** Texts with an underline that is not their style's, whose words come from a property. */
  underlined: Set<string>;
  page: PageNode | null;
  font: (family: string, weight: number) => Face;
}

/** The font a family has for a weight: `weight` is the one it is drawn in, and `why` says it when that isn't the one asked for. */
export interface Face { font: FontName; weight: number; why?: string }

/** What a field is tied to, by its key. One from a team's library isn't among the file's own, and has the library's number in its id. */
export function tieTo(walk: Walk, id: string, else_ = "a variable that isn't the kit's"): One {
  const key = walk.keys.get(id);
  if (key === undefined && !walk.here.has(id) && !/\/|,./.test(id)) return { tie: DELETED, old: true };
  return { tie: key ?? else_, ...(walk.old.has(id) ? { old: true } : {}) };
}

/** What a variable holds, in the first of its modes: ours have no other. */
export function heldIn(walk: Walk, v: Variable): One {
  const [now] = Object.values(v.valuesByMode);
  if (typeof now !== "object") return now;
  if ("id" in now) return tieTo(walk, now.id);
  if (!("r" in now)) return "something else";
  return { r: now.r, g: now.g, b: now.b, a: "a" in now ? now.a : 1 };
}

/** What Figma says of a field. Of a text with several values in it, it says only that. */
export const single = (v: unknown): One => (typeof v === "symbol" ? "different values" : (v as One));

/** The code's reason for a value that only says how its row is laid out needs no line in Check. */
export const reason = (v?: Value<unknown>) => (v?.plain && !v.plain.startsWith("layout") ? v.plain : undefined);

/** What the plugin has given a thing before, by its field. */
export const had = (thing: Thing): Record<string, Held> => JSON.parse(note(thing, "last") || "{}");
/** The key a thing is to have, where it has another still. */
export const keyToBe = ({ as }: Walk, key: string) => (as && (key === as.from || key.startsWith(`${as.from}/`)) ? as.to + key.slice(as.from.length) : key);
/** Leaves a field as someone made it. A slot in a copy is drawn anew when it first changes, and what it holds is then found by its key. */
export const leave = (walk: Walk, thing: Thing, field: string) => [thing.id, keyToBe(walk, keyOf(thing))].forEach((it) => walk.yours.add(`${it}\n${field}`));
/** Whether a field stays as someone made it. */
export const isYours = (walk: Walk, thing: Thing, field: string) => [thing.id, keyToBe(walk, keyOf(thing))].some((it) => walk.yours.has(`${it}\n${field}`));
/** Leaves out a layer that someone deleted: there is no thing to find it by, only its key. */
export const leaveOut = (walk: Walk, key: string) => void walk.yours.add(`${keyToBe(walk, key)}\nlayer`);
export const isLeftOut = (walk: Walk, key: string) => walk.yours.has(`${keyToBe(walk, key)}\nlayer`);

/** Notes a value given to a field outside `settle`, so that it isn't taken for a person's later. */
export const learn = (thing: Thing, field: string, value: Held) => keep(thing, "last", JSON.stringify({ ...had(thing), [field]: value }));

/** Forgets what the code no longer says anything of. When it does again, what is there is nobody's change of the code's. */
export function forgetUnasked(walk: Walk) {
  for (const { thing, fields } of walk.asked.values()) {
    if ("removed" in thing && thing.removed) continue;
    const last = Object.entries(had(thing));
    const kept = last.filter(([field]) => fields.has(field));
    if (kept.length < last.length) keep(thing, "last", JSON.stringify(Object.fromEntries(kept)));
  }
}

/**
 * What the file has and the code no longer does: said, and left for a person to delete. What it was given is forgotten:
 * its tokens go on without the code, so when the code has it again, what is there is nobody's change of the code's. A
 * property is no thing: what it was given is its part's to forget.
 */
export function gone(walk: Walk, key: string, label: string, thing: Thing | null, says = "It stays until you delete it", but?: string) {
  forget(walk, key, thing, but);
  walk.changes.push({ key, what: "gone", says: `${label} is no longer in the code. ${says}` });
  walk.unexplained.push({ layer: label, field: "layer", value: "there", reason: "the code no longer has it" });
}
/** Forgets what was given to a thing the code no longer has, and to all it holds, but for what is to be known of it from then on. */
export function forget(walk: Walk, key: string, thing: Thing | null, but = "") {
  if (!walk.write || !thing) return;
  const its = "children" in thing ? (thing as Thing & ChildrenMixin).findAll((n) => keyOf(n).startsWith(`${key}/`)) : [];
  if (note(thing, "last") !== but) keep(thing, "last", but);
  for (const t of its) if (note(t, "last")) keep(t, "last", "");
}

/** Whether a field is only tied again to a token, or a style, that is made again after someone deleted it. That is said there. */
const isTiedAgain = (walk: Walk, now: Held, want: Held) => tiesIn(now).includes(DELETED) && walk.changes.some((c) => c.what === "make" && tiesIn(want).includes(c.key));

/** A description as Figma keeps it: with nothing at either end, and one kind of line end. */
export const asKept = (description: string) => description.replace(/\r\n?/g, "\n").trim();

/** A field someone changed, as it is said to them. */
function byThem(label: string, theme: string | undefined, s: Setting, was: Held, now: Held) {
  const word = s.called ?? wordFor(s.field);
  const [from, to] = [was, now].map((v) => told(s.field, v, theme));
  return `${s.field ? `${label}: ${word}` : label} ${isMany(word) ? "were" : "was"} changed by hand${s.says || from === to ? "" : ` from ${from} to ${to}`}`;
}

/** What a field was given last, as it would be by now. None where that isn't known, or where only Figma changes it. */
function given(s: Setting, last: Record<string, Held>, now: Held): Held | undefined {
  if (s.figmas) return undefined;
  const was = s.always ?? (s.field in last ? last[s.field] : s.before?.(last));
  return was === undefined ? undefined : (s.since?.(was, now) ?? was);
}
/** Whether someone changed a field since it was given. */
const isByHand = (s: Setting, was: Held | undefined, now: Held) => was !== undefined && !same(now, was, s.within);
/** Whether a field has the code's value. Only one that was given already may be a little off, where Figma moved it: a new one comes exactly. */
const isRight = (s: Setting, was: Held | undefined, now: Held) => same(now, s.want, was !== undefined && same(was, s.want) ? s.within : undefined) && !isOld(now);
/**
 * Whether the code has by now what someone gave: a token that comes to the value they typed, or to the one they made, a
 * text style that sets words as theirs are, or a line that nobody sees where they took it away. Then that is no longer theirs, and has the code's. As long as the code is as
 * it was given, a token or a style of their own is their choice.
 */
function isMet(walk: Walk, s: Setting, was: Held | undefined, now: Held) {
  const given = new Map([...[...walk.own].map(([key, v]) => [key, heldIn(walk, v)] as const), ...walk.changes.flatMap((c) => (c.what === "yours" && c.value?.field === "" ? [[c.key, c.value.now] as const] : []))]);
  const asGiven = was !== undefined && same(was, s.want, s.within);
  const comes = (field: string) => (tie: string) => (asGiven && isOwn(tie) ? undefined : comesTo(walk.kit, tie, field, given));
  const style = s.field === "textStyle" && !asGiven && walk.kit.textStyles.find((t) => t.key === tiesIn(s.want)[0]);
  if (style) {
    const [letters, says] = [Object.entries(s.along?.(now) ?? {}), styleHolds(style.fields)];
    if (letters.length && letters.every(([f, v]) => meets(says[f] ?? null, v, comes(f)))) return true;
  }
  return meets(s.want, now, comes(s.field), s.within) || (!asGiven && isUnseen(s.want) && isUnseen(now));
}

/** Notes that the code has what someone made a token for, and all that one leads to: unless something is tied to it again, it is no longer new to the code. */
export function isOver(walk: Walk, key: string) {
  const v = walk.own.get(key);
  if (!v || walk.met.has(key)) return;
  walk.met.add(key);
  const now = heldIn(walk, v);
  if (walk.write) keep(v, "done", JSON.stringify(now));
  tiesIn(now).forEach((tie) => isOver(walk, tie));
}

/**
 * What someone did to a thing that is made again in another kind, which has the code's values: said, for it goes with the
 * old one. `code`: the settings are what the new one is given, and what is the same there isn't lost.
 */
export async function sayTheirs(walk: Walk, thing: Thing, label: string, key: string, settings: Setting[], code = false) {
  const last = had(thing);
  for (const s of settings) {
    const now = await s.now();
    const was = given(s, last, now);
    if (isByHand(s, was, now) && !(code && isRight(s, was, now))) walk.changes.push({ key, what: "by hand", says: byThem(label, themeOf(keyToBe(walk, key)), s, was!, now) });
  }
}

/**
 * Brings a thing's fields to what the kit says, but for those someone changed, which stay. `label` names it to a person;
 * `quiet` is for a thing just made, whose making was said already.
 */
export async function settle(walk: Walk, thing: Thing, label: string, key: string, all: Setting[], quiet = false) {
  const last = walk.taken.get(thing.id)?.last ?? had(thing);
  const theme = themeOf(keyToBe(walk, key));
  // A thing just made has nothing noted: if a Draw stops before the end of it, nothing of it reads as someone's.
  const fresh = !Object.keys(last).length;
  const noted = () => keep(thing, "last", JSON.stringify(last));
  const read = new Map<Setting, Held>();
  if (!walk.write) for (const s of all) {
    const now = await s.now();
    read.set(s, now);
    const was = given(s, last, now);
    if (isRight(s, was, now) || !isByHand(s, was, now) || isYours(walk, thing, s.field) || isMet(walk, s, was, now)) continue;
    if (walk.closing) last[s.field] = now;
    else if (s.theirs || !(walk.back || s.needed?.(now))) leave(walk, thing, s.field);
  }
  if (walk.closing) {
    if (note(thing, "last") && JSON.stringify(last) !== note(thing, "last")) noted();
    return;
  }
  const settings = all.filter((s) => !s.on?.some((f) => isYours(walk, thing, f)));
  if (walk.write) walk.asked.set(thing.id, { thing, fields: new Set([...(walk.asked.get(thing.id)?.fields ?? []), ...settings.map((s) => s.field)]) });
  // What came from another file has new ids. The one that is taken for ours from then on is ours.
  if (walk.write && note(thing, "id") !== thing.id) keep(thing, "id", thing.id);
  let learnt = false;
  for (const s of settings) {
    const now = read.has(s) ? read.get(s)! : await s.now();
    const word = s.called ?? wordFor(s.field);
    const was = given(s, last, now);
    const right = isRight(s, was, now);
    if (right) {
      for (const { value, why } of s.each ?? [s.want].flat().map((value) => ({ value, why: s.why }))) {
        if (isTie(value)) walk.tied++;
        else if (why) walk.plain.push({ layer: label, field: word, value: told(s.field, value), reason: why });
      }
    }
    const met = !right && isByHand(s, was, now) && isMet(walk, s, was, now);
    const byHand = !right && isByHand(s, was, now) && s.late?.(now) !== false && !met;
    const yours = !right && (isYours(walk, thing, s.field) || (byHand && Boolean(s.late && (s.theirs || !walk.back))));
    if (yours) leave(walk, thing, s.field);
    if (met) tiesIn(now).forEach((tie) => isOver(walk, tie));
    if (!right && !(s.theirs && yours)) {
      // Two gradients of the same colours read alike: then it is said only that they differ.
      const [is, to] = [now, s.want].map((v) => told(s.field, v, theme));
      const says = s.says ?? (is === to ? (isMany(word) ? "change" : "changes") : undefined);
      walk.unexplained.push({ layer: label, field: word, ...(says ? { value: "not the code's", reason: "the code has another" } : { value: is, reason: `the code has ${to}` }) });
      if (!quiet && (byHand || !isTiedAgain(walk, now, s.want))) {
        const goes = byHand ? undefined : s.goes;
        const what = s.field ? `${goes?.label ?? label}: ${word}` : label;
        // Where it stays, what the code has by now is said too, if that is another than it was given.
        const both = yours && !walk.as?.alone && !same(was!, s.want, s.within);
        const also = both ? `, and in the code${s.says || to === told(s.field, was!, theme) ? " too" : ` to ${to}`}` : "";
        const along = Object.entries((yours && s.along?.(now)) || {});
        walk.changes.push({ key: goes?.key ?? key, what: yours ? "yours" : byHand ? "by hand" : "change", ...(s.aside || goes ? { aside: true } : {}), says: byHand ? byThem(label, theme, s, was!, now) + also : says ? `${what} ${says}` : `${what} ${isMany(word) ? "go" : "goes"} from ${is} to ${to}${s.and ? `, and ${s.and}` : ""}`, ...(yours && !s.says ? { value: { field: s.field, was: was!, now, ...(both ? { code: s.want } : {}), ...(along.length ? { along: Object.fromEntries(along) } : {}) } } : {}) });
      }
      if (walk.write && !yours) {
        await s.set();
        walk.again.get(thing.id)?.forEach((again) => again());
      }
    }
    if (!walk.write || s.always !== undefined) continue;
    // What is someone's is measured from what it was given, until it is over, under whichever field that is noted by now.
    // A row's order only learns what came since.
    const to = s.notes ?? s.want;
    const gave = !yours ? to : s.field in last ? s.since?.(last[s.field], to) : was;
    if (gave === undefined || (s.field in last && same(last[s.field], gave))) continue;
    last[s.field] = gave;
    learnt = true;
    // At once, so that a Draw that is stopped leaves nothing that looks like someone's.
    if (!fresh) noted();
  }
  if (learnt && fresh) noted();
}
