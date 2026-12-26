// A layer of the kit as a layer in Figma: made if it isn't there, then brought to what the kit says, then its own layers.
import { lookName, type Kit, type Layer, type Look, type Rgba, type Value } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { digest, drawnFrom, imported, isDrawnAs, painted, piecesOf, redraw, strangersIn } from "./drawings.ts";
import { isRow, keep, keyOf, mark, note, noted, own } from "./keys.ts";
import { keyShown, lookIn, nameOf, strayLook } from "./looks.ts";
import { paintSetting, shadowSetting, shownOf } from "./paint.ts";
import { isTie, PART, tiesIn } from "../../skills/figma-design-system/scripts/held.mjs";
import { numberIn, propertyOf, reaches } from "./properties.ts";
import { forget, gone, had, isLeftOut, isOld, isYours, keyToBe, leave, leaveOut, reason, same, say, sayTheirs, settle, single, tieTo, type Held, type One, type Setting, type Walk } from "./settle.ts";
import { filledByHand, isBare, isStart, shownAs, slotIn, slotSetting, slotShown, start } from "./slots.ts";
import { calledFont, lettersOf, styleOf } from "./styles.ts";

type Fields = Layer["fields"];
/** A layer that may have a key of its own, by which it is found wherever it stands, in place of one made of its place. */
export type Keyed = Layer & { key?: string };
type Parent = SceneNode & ChildrenMixin;
type Frame = FrameNode | ComponentNode | SlotNode;
type Shaped = Frame | RectangleNode | VectorNode;

const CORNERS = ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"] as const;
const SIDES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] as const;
/** What each of these is called where all of a kind have one value. */
const TOGETHER: Record<string, string> = Object.fromEntries([...CORNERS.map((f) => [f, "cornerRadius"]), ...SIDES.map((f) => [f, "strokeWeight"])]);

/** A plain value, with why. */
export const plainly = <T>(value: T, plain = "layout"): Value<T> => ({ value, plain });
/** A tie to a colour. Its value is the variable's. */
export const tiedTo = (tie: string): Value<Rgba> => ({ value: { r: 0, g: 0, b: 0, a: 1 }, tie });

interface At {
  parent: BaseNode & ChildrenMixin;
  index: number;
  key: string;
  /** What it is called to a person: "Chip, Theme=Light, Fill=Step". */
  label: string;
  /** Its part was just made, which was said already. */
  quiet?: boolean;
  /** On the page by itself, not in a part: a person may hide it. */
  loose?: boolean;
  /** What is there under its key, but of another kind. */
  old?: SceneNode | null;
}

const laid = (layer: Layer) => Boolean(layer.kind === "slot" || layer.layers?.length || layer.fields.layoutMode);

const isDrawing = (n: SceneNode) => n.type === "FRAME" && note(n, "drawing") !== "";
/** Whether it is a box, with or without something in it: those have the same fields. */
const isBox = (n: SceneNode) => ["FRAME", "RECTANGLE", "SLOT"].includes(n.type) && !isDrawing(n);
/** Whether a layer in Figma is of the kind the kit has: one of another kind can't be given its values. */
function fits(layer: Layer, n: SceneNode) {
  const drawing = isDrawing(n);
  if (layer.kind === "frame") return laid(layer) ? n.type === "FRAME" && !drawing : n.type === "RECTANGLE";
  return layer.kind === "shape" ? drawing : n.type === { text: "TEXT", copy: "INSTANCE", slot: "SLOT" }[layer.kind];
}
const KINDS = { frame: "a frame", shape: "a drawing", text: "text", copy: "a copy", slot: "a slot" };

/** The kit's own layer in what holds it, by its key and its kind. */
export const mine = (parent: ChildrenMixin, key: string, layer: Layer) => own((parent.children as readonly SceneNode[]).filter((n) => keyOf(n) === key && fits(layer, n))) ?? null;

/** What can hold layers, of a part's own. What a copy holds is its part's. */
const HOLDS = ["FRAME", "COMPONENT", "SLOT", "GROUP", "BOOLEAN_OPERATION", "SECTION"];
/** Every layer under this one, but not what copies hold. */
const under = (n: ChildrenMixin): SceneNode[] => (n.children as readonly SceneNode[]).flatMap((c) => [c, ...(HOLDS.includes(c.type) ? under(c as Parent) : [])]);

/** The kit's own layer where a person moved it, somewhere else in its part. */
function strayed(parent: Parent, key: string, layer: Layer) {
  let root: BaseNode | null = parent;
  if (!inCopy(parent)) while (root && root.type !== "COMPONENT") root = root.parent;
  return (root && own(under(root as ComponentNode).filter((n) => keyOf(n) === key && fits(layer, n)))) || null;
}

const keyIn = (at: At, l: Keyed) => l.key ?? `${at.key}/${l.name}`;
/** What a layer holds that the one made in its place holds too. */
const goingOver = (old: SceneNode, layer: Layer, at: At) => new Map((layer.layers ?? []).flatMap((l) => {
  const n = HOLDS.includes(old.type) && layer.kind !== "copy" && mine(old as Parent, keyIn(at, l), l);
  return n ? [[l, n] as const] : [];
}));
/** Whether a layer holds anything of a person's, but for what goes over: a layer of their own, or one in a copy's slot. */
function holdsTheirs(walk: Walk, n: SceneNode, key: string, over: readonly SceneNode[] = []): boolean {
  if (n.type === "INSTANCE") return filledByHand(walk, n);
  if (!HOLDS.includes(n.type)) return false;
  return (n as Parent).children.some((c) => !over.some((o) => o.id === c.id) && (!keyOf(c).startsWith(`${key}/`) || holdsTheirs(walk, c, key)));
}

/** What is noted of a layer the code no longer has: that it is to be hidden. One that shows after that is shown by someone. */
const HIDDEN = JSON.stringify({ visible: "hidden" });
/**
 * A layer the code no longer has in what holds it. It is hidden, so that its look is as the code has it, and stays for a
 * person to delete. One that holds something of theirs, or that they showed again, stays as it is. So does one in the
 * Foundations: they show what the file has, and the token stays in it too.
 */
function leftOver(walk: Walk, at: At, n: SceneNode) {
  const [key, label] = [keyOf(n), `${at.label}, ${n.name}`];
  if (n.visible && isRow(key.split("/", 3).join("/"))) return gone(walk, key, label, n);
  if (n.visible && holdsTheirs(walk, n, key)) return gone(walk, key, label, n, "It holds something of yours, so it stays as it is", HIDDEN);
  if (n.visible && had(n).visible === "hidden" && !walk.back) return gone(walk, key, label, n, undefined, HIDDEN);
  if (n.visible) {
    walk.changes.push({ key, what: "change", says: `${label} is no longer in the code, so it is hidden` });
    walk.unexplained.push({ layer: label, field: "layer", value: "there", reason: "the code no longer has it" });
    if (walk.write) n.visible = false;
  } else {
    walk.changes.push({ key, what: "gone", says: `${label} is no longer in the code. It stays hidden until you delete it` });
    walk.plain.push({ layer: label, field: "layer", value: "hidden", reason: "no longer there" });
  }
  forget(walk, key, n, HIDDEN);
}

/** Everything the plugin noted of a layer, read from the layer alone: for one the code has no more. */
function seenOf(walk: Walk, n: SceneNode): Setting[] {
  const as = (field: string, now: Setting["now"], called?: string): Setting => ({ field, ...(called && { called }), want: null, now, set: () => {} });
  const read = (field: string, into: readonly string[] = [field]) => as(field, () => heldBy(walk, n, into));
  const own = [shown(n)];
  if ("fills" in n) own.push(paintSetting(walk, n, "fills", []));
  if ("strokes" in n) own.push(paintSetting(walk, n as Shaped, "strokes", []));
  if ("effects" in n) own.push(shadowSetting(walk, n, []));
  if (isDrawing(n)) own.push({ ...as("drawing", () => drawnFrom(n, keyOf(n))), says: "is new" });
  if (n.type === "TEXT") own.push(as("textStyle", () => styleOf(walk, n)));
  else if (n.type !== "VECTOR") own.push(read("cornerRadius", CORNERS), read("strokeWeight", SIDES));
  if (n.type === "INSTANCE") {
    const words = Object.entries(propertiesOf(n)).filter(([, p]) => p.type === "TEXT");
    const look = async () => {
      const main = await n.getMainComponentAsync();
      return (main && keyShown(walk, main)) || NOT_OURS;
    };
    own.push({ ...as("look", look), since: byNow(walk) }, copySize(walk, n, "layoutSizingHorizontal"), copySize(walk, n, "layoutSizingVertical"), ...words.map(([id, p]) => as(`property ${numberIn(id)}`, () => p.value as string, id.slice(0, id.lastIndexOf("#")))));
  }
  // The rest is noted as Figma has it, but for what it keeps in a form of its own. A layer's name is anyone's.
  const rest = Object.keys(had(n)).filter((f) => f in n && !own.some((s) => s.field === f) && !["constraints", "fontName", "name"].includes(f));
  return [...own, ...rest.map((f): Setting => (f === "width" || f === "height" ? { ...read(f), since: (last, now) => (isHeld(walk, n as Shaped, f, last) ? now : last) } : read(f)))];
}

/** Says what a person did to a layer that goes, for the code has another in its place, and to those that go with it. */
async function sayGoing(walk: Walk, n: SceneNode, label: string, key: string, over: readonly SceneNode[], code?: Setting[]) {
  await sayTheirs(walk, n, label, key, code ?? [...seenOf(walk, n), ...(n.type === "INSTANCE" ? await ownSettings(walk, n) : [])], Boolean(code));
  if (isDrawing(n)) for (const v of piecesOf(n, key)) await sayTheirs(walk, v, label, key, seenOf(walk, v));
  else if (HOLDS.includes(n.type)) for (const c of (n as Parent).children) {
    const its = keyOf(c);
    if (its.startsWith(`${key}/`) && !over.some((o) => o.id === c.id)) await sayGoing(walk, c, `${label}, ${its.slice(key.length + 1)}`, its, over);
  }
}

/** Draws a layer and all it holds, or says what it would do. Without `write`, a layer that isn't there is null. */
export async function drawLayer(walk: Walk, node: SceneNode | null, layer: Layer, at: At): Promise<SceneNode | null> {
  let quiet = at.quiet ?? false;
  if (node && layer.kind === "slot" && walk.write && isBare(node as SlotNode)) {
    // Its property was deleted, which is said of its part: another in its place takes all it holds.
    const old = node as SlotNode;
    node = made(walk, layer, { ...at, index: at.parent.children.indexOf(old) });
    for (const n of old.children.slice()) (node as SlotNode).appendChild(n);
    old.remove();
    quiet = true;
  }
  if (!node) {
    const { old } = at;
    const over = old ? goingOver(old, layer, at) : new Map<Keyed, SceneNode>();
    const stays = old ? holdsTheirs(walk, old, at.key, [...over.values()]) : false;
    if (old) {
      walk.changes.push({ key: at.key, what: "change", says: `${at.label} is now ${KINDS[layer.kind]}${stays ? ". What was there holds something of yours, so it stays beside it" : ""}` });
      const boxes = isBox(old) && (layer.kind === "frame" || layer.kind === "slot");
      if (!stays) await sayGoing(walk, old, at.label, at.key, [...over.values()], boxes ? settingsOf(walk, { ...layer, kind: "frame" }, old, at.key) : undefined);
    } else if (!quiet) walk.changes.push({ key: at.key, what: "make", says: at.label });
    if (!walk.write) {
      walk.unexplained.push({ layer: at.label, field: "layer", value: old ? "of another kind" : "not there", reason: "the code has it" });
      await comeAlong(walk, layer.layers ?? [], at, over);
      return null;
    }
    node = made(walk, layer, at);
    // With nothing in between, so that a stop never leaves both. Without its key it is a layer of the person's own.
    for (const n of over.values()) (node as Parent).appendChild(n);
    if (stays) keep(old!, "key", "");
    else old?.remove();
    quiet = true;
  }
  const inRow = !at.loose && (layer.place ?? "row") === "row" && inARow(node);
  const seen = at.loose && had(node).visible === undefined ? [] : [shown(node, layer.hidden)];
  const all = layer.kind === "copy" ? await copySettings(walk, layer, node as InstanceNode) : settingsOf(walk, layer, node, at.key);
  await settle(walk, node, at.label, at.key, [...seen, ...(inRow ? [rowSetting(node as Frame, true)] : []), ...all], quiet);
  if (layer.kind === "shape") {
    // Another drawing takes the place of all its pieces, and what someone made of them goes with those.
    const theirs = isYours(walk, node, "drawing");
    const goes = !theirs && drawnFrom(node, at.key) !== digest(layer);
    // Those of a drawing that is someone's have the lines and fills of the one it was made from.
    if (!theirs || isDrawnAs(node, layer)) for (const v of piecesOf(node, at.key)) await settle(walk, v, at.label, `${at.key}/drawing`, lineSettings(walk, layer, v).map((s) => ({ ...s, needed: () => goes })), quiet);
    for (const n of strangersIn(node, at.key)) {
      // A part can have been a box before it was a drawing.
      if (keyOf(n).startsWith(`${at.key}/`)) leftOver(walk, at, n);
      else theirOwn(walk, at, n);
    }
  }
  const inside = { ...at, quiet };
  if (layer.kind !== "copy" && laid(layer)) await drawInside(walk, node as Parent, layer.layers ?? [], inside);
  const part = layer.kind === "copy" ? (walk.tops.get(layer.of!) as ComponentSetNode | undefined) : undefined;
  const look = part ? await (node as InstanceNode).getMainComponentAsync() : null;
  // One that shows a part of someone's own has none of the slots the code fills.
  if (part && isYours(walk, node, "look") && look?.parent?.id !== part.id) return node;
  for (const [name, held] of Object.entries(layer.slots ?? {})) {
    const property = part && propertyOf(walk, part, name);
    const slot = property ? slotIn(node as InstanceNode, property) : null;
    if (!property || !slot) {
      if (walk.write) throw new Error(`${at.label} has no slot ${name} to fill. Draw again to put it back.`);
      // It is made with its part, and what goes in it comes with that.
      for (const l of held) await drawLayer(walk, null, l, { ...inside, key: `${at.key}/${l.name}`, label: `${at.label}, ${l.name}` });
      continue;
    }
    await settle(walk, node, at.label, at.key, [start(walk, slot, name, layer.of!, quiet), slotShown(slot, name, held.some((l) => !l.hidden), look)], quiet);
    await drawInside(walk, slot, held, { ...inside, key: `${at.key}/${numberIn(property)}` }, { copy: node as InstanceNode, of: layer.of!, name, number: numberIn(property) });
  }
  // A slot an older kit filled and this one leaves to the part: what was drawn there is said, like all the code no longer has.
  for (const p of part ? propsOf(walk, layer) : []) {
    const property = p.kind === "SLOT" && !layer.slots?.[p.name] && propertyOf(walk, part!, p.name);
    const slot = property && `order of ${numberIn(property)}` in had(node) ? slotIn(node as InstanceNode, property) : null;
    // It then shows where the part's own does.
    if (property && slot && shownAs(numberIn(property)) in had(node)) await settle(walk, node, at.label, at.key, [slotShown(slot, p.name, !slotOf(walk, layer, p.name)?.hidden, look)], quiet);
    if (property && slot) await drawInside(walk, slot, [], { ...inside, key: `${at.key}/${numberIn(property)}` }, { copy: node as InstanceNode, of: layer.of!, name: p.name, number: numberIn(property) });
  }
  // How far it is from a side is known once it holds what it holds.
  if (layer.place === "own") await settle(walk, node, at.label, at.key, placeSettings(walk, layer, node as Frame), quiet);
  return node;
}

/**
 * Draws a look, or says what it would do. While its layers have the keys of another, they are found by those, and what is
 * said of them is said by the look's own. `alone`: the code doesn't have it.
 */
export async function drawLook(walk: Walk, node: SceneNode, tree: Layer, at: At, alone = false) {
  const said = [walk.changes.length, walk.added.length];
  walk.as = { from: keyOf(node), to: at.key, alone };
  await drawLayer(walk, node, tree, { ...at, key: keyOf(node) });
  for (const it of [...walk.changes.slice(said[0]), ...walk.added.slice(said[1])]) it.key = keyToBe(walk, it.key);
  delete walk.as;
}

/** Makes a layer, named, keyed and in its place with nothing in between, so that a stop never leaves a stray one. */
function made(walk: Walk, layer: Layer, at: At): SceneNode {
  const node = create(walk, layer, at);
  mark(node, at.key);
  walk.made.add(node.id);
  // Figma names a slot after its property.
  node.name = layer.kind === "slot" ? layer.prop! : layer.name;
  // A new slot can be where it belongs already, after everything else.
  const last = at.parent.children.length - (node.parent?.id === at.parent.id ? 1 : 0);
  if (node.parent?.id !== at.parent.id || at.index < last) at.parent.insertChild(Math.min(at.index, last), node);
  return node;
}

const inARow = (n: SceneNode) => Boolean(n.parent && "layoutMode" in n.parent && n.parent.layoutMode !== "NONE");
/** Whether a layer stands in the row of what holds it, or out of it. */
function rowSetting(n: Frame, inside: boolean): Setting {
  const say = (it: boolean) => (it ? "in its row" : "out of its row");
  return {
    field: "place", want: say(inside), now: () => say(n.layoutPositioning !== "ABSOLUTE"), set: () => void (n.layoutPositioning = inside ? "AUTO" : "ABSOLUTE"),
    along: (): Record<string, Held> => (inside ? { "distance from the left": n.x, "distance from the top": n.y } : {}),
  };
}

/** On by default. The browser shows no part that is hidden, so none in the kit is. */
const shown = (n: SceneNode, hidden = false): Setting => ({ field: "visible", want: hidden ? "hidden" : "shown", now: () => (n.visible ? "shown" : "hidden"), set: () => void (n.visible = !hidden) });

/**
 * A layer of the kit's that stands somewhere else: one known by itself, or one a person moved within its part. That it
 * does is said. What they did to it is its own to say, however new what is to hold it.
 */
function elsewhere(walk: Walk, parent: Parent, child: Keyed, label: string, at: At): SceneNode | null {
  const key = keyIn(at, child);
  const known = child.key ? walk.tops.get(child.key) : undefined;
  const node = known ? (fits(child, known) ? known : null) : at.loose ? null : strayed(parent, key, child);
  if (!node) return null;
  walk.away.add(node.id);
  // One known by itself changes places when the code's name for it does, so it isn't said to be a person's doing.
  if (!child.key) walk.changes.push({ key, what: "by hand", says: `${label}: its place was changed by hand` });
  else if (!at.quiet) walk.changes.push({ key, what: "change", says: `${label}: put in its place` });
  walk.unexplained.push({ layer: label, field: "layer", value: "in another place", reason: `the code has it in ${at.label}` });
  return node;
}

/** In a plan, what is to go into a layer that is still to be made: what goes over from the one in its place, and what stands elsewhere. */
async function comeAlong(walk: Walk, layers: Keyed[], at: At, over = new Map<Keyed, SceneNode>()) {
  for (const child of layers) {
    const [key, label] = [keyIn(at, child), `${at.label}, ${child.name}`];
    const node = over.get(child) ?? (at.old ? null : elsewhere(walk, at.parent as Parent, child, label, { ...at, quiet: true }));
    if (node) await drawLayer(walk, node, child, { ...at, key, label, quiet: false, old: null });
    else await comeAlong(walk, child.layers ?? [], { ...at, key, label });
  }
}

/** A layer that a person added: it stays, and Check names it. */
function theirOwn(walk: Walk, at: Pick<At, "key" | "label">, n: SceneNode) {
  const label = `${at.label}, ${n.name}`;
  walk.unexplained.push({ layer: label, field: "layer", value: "there", reason: "the code doesn't have it" });
  walk.added.push({ key: at.key, label });
}

const holdsSlot = (l: Layer): boolean => l.kind === "slot" || (l.layers ?? []).some(holdsSlot);
/**
 * Whether a layer that someone deleted is made again all the same: the part's copies reach its slots, and one whose own
 * layers still stand in the part was taken from round them, which are then put back in their place.
 */
function isMissed(parent: Parent, layer: Layer, key: string) {
  let root: BaseNode = parent;
  if (!inCopy(parent)) while (root.type !== "COMPONENT" && root.parent && HOLDS.includes(root.parent.type)) root = root.parent;
  return holdsSlot(layer) || under(root as ComponentNode).some((n) => keyOf(n).startsWith(`${key}/`));
}

/** Draws what a layer holds, or a slot of a copy, each in its place. What a person added there stays, and Check names it. */
async function drawInside(walk: Walk, parent: Parent, layers: Keyed[], at: At, slot?: { copy: InstanceNode; of: string; name: string; number: string }) {
  const keyFor = (l: Keyed) => keyIn(at, l);
  const order = slot ? `order of ${slot.number}` : "order";
  // What stood in it when it was last drawn. What of that isn't there, someone deleted.
  const stood = String(had(slot?.copy ?? parent)[order] ?? "").split(", ");
  // Looked up again each time: a slot in a copy is drawn anew when it first changes.
  const there = (l: Layer) => mine(parent, keyFor(l), l);
  for (const [index, child] of layers.entries()) {
    const key = keyFor(child);
    const label = `${at.label}, ${child.name}`;
    let node = there(child);
    const away = node ? null : elsewhere(walk, parent, child, label, at);
    if (away) {
      if (walk.write) parent.insertChild(Math.min(index, parent.children.length), away);
      node = walk.write ? there(child) : away;
    }
    const old = node ? null : (parent.children.find((c) => keyOf(c) === key) ?? null);
    const deleted = !node && !old && stood.includes(child.name);
    if (deleted && !walk.write && !walk.back && !isMissed(parent, child, key)) leaveOut(walk, key);
    const out = isLeftOut(walk, key);
    if (deleted) walk.changes.push({ key, what: out ? "yours" : "by hand", says: `${label} was deleted by hand`, ...(out ? { value: { field: "layer", was: "there", now: "deleted" } } : {}) });
    if (out) {
      walk.unexplained.push({ layer: label, field: "layer", value: "not there", reason: "the code has it" });
      continue;
    }
    // One that came along isn't new, however new what holds it: a person may have been in it.
    const quiet = (at.quiet || deleted) && !node;
    const drawn = await drawLayer(walk, node, child, { parent, index, key, label, quiet, loose: at.loose, old });
    if (drawn && child.key) await settle(walk, drawn, label, key, [{ field: "name", want: child.name, theirs: true, now: () => drawn.name, set: () => void (drawn.name = child.name) }], quiet);
  }
  const known = new Set(layers.map(keyFor));
  const ours = new Set(layers.flatMap((l) => there(l)?.id ?? []));
  for (const n of parent.children) {
    if (ours.has(n.id) || walk.away.has(n.id) || (slot && isStart(walk, slot.of, n))) continue;
    // Of another kind, and said already.
    if (known.has(keyOf(n)) && !walk.write && !layers.some((l) => keyFor(l) === keyOf(n) && there(l))) continue;
    // Another group's, or its token is gone: said where the Foundations are drawn.
    if (isRow(keyOf(n)) && !known.has(keyOf(n))) continue;
    if (keyOf(n).startsWith(`${at.key}/`) && !known.has(keyOf(n))) leftOver(walk, at, n);
    else theirOwn(walk, at, n);
  }
  const now = () => {
    const names = new Map(layers.map((l) => [there(l)?.id, l.name]));
    return parent.children.flatMap((n) => names.get(n.id) ?? []);
  };
  const has = now();
  await settle(walk, slot?.copy ?? parent, at.label, at.key, [{
    field: order,
    ...(slot ? { called: `order of ${slot.name}` } : {}),
    want: layers.flatMap((l) => (has.includes(l.name) ? l.name : [])).join(", "),
    notes: layers.flatMap((l) => (has.includes(l.name) || isLeftOut(walk, keyFor(l)) ? l.name : [])).join(", "),
    now: () => now().join(", "),
    since,
    // Only ours change places, among the places they have: what a person put between them stays there.
    set: () => {
      const all = layers.flatMap((l) => (there(l) ? { l, n: there(l)! } : []));
      const row = parent.children.map((c) => (all.some(({ n }) => n.id === c.id) ? null : c.id));
      for (const [i, theirs] of row.entries()) {
        if (theirs) continue;
        const { l, n } = all.shift()!;
        // A slot in a copy is drawn anew when it first changes.
        const it = n.removed ? there(l)! : n;
        const next = row.slice(i).find(Boolean);
        if (next) parent.insertChild(parent.children.findIndex((c) => c.id === next), it);
        else parent.appendChild(it);
      }
    },
    // A token that comes back stands last until then, which is nobody's doing, and a group's names are many.
    ...(layers.some((l) => l.key) ? { figmas: true, says: "is put as the code has it" } : {}),
  }], at.quiet);
  // One kept to both sides, or a ring inside, came while what holds it was still small: now that all is in, once more.
  if (walk.write) for (const l of layers) {
    const n = l.place === "own" || l.place === "outside" ? there(l) : null;
    if (n) await settle(walk, n, `${at.label}, ${l.name}`, keyFor(l), l.place === "own" ? placeSettings(walk, l, n as Frame) : ringSettings(l, n as Frame), true);
  }
}

/** The order a row was last put in, as it would be by now: what the code has dropped since is out of it, and what it has again is where it is. */
function since(last: Held, now: Held): Held {
  const [was, is] = [last, now].map((v) => String(v).split(", "));
  const both = was.filter((name) => is.includes(name));
  return is.map((name) => (was.includes(name) ? both.shift()! : name)).join(", ");
}

const inCopy = (n: BaseNode | null): boolean => n !== null && (n.type === "INSTANCE" || inCopy(n.parent));

/** The variant a copy copies, if it is there. One that is out of its part goes back into it. */
function lookFor(walk: Walk, of: string, look: Look) {
  const set = walk.tops.get(of) as ComponentSetNode | undefined;
  const key = `${of}/${lookName(look)}`;
  return (set && lookIn(walk, set, key)) ?? strayLook(walk, key, nameOf(walk, of, look));
}
function original(walk: Walk, of: string, look: Look): ComponentNode {
  const found = lookFor(walk, of, look);
  if (!found) throw new Error(`There is no ${of} with ${lookName(look)} to copy. Draw again to put it back.`);
  return found;
}

function create(walk: Walk, layer: Layer, at: At): SceneNode {
  if (layer.kind === "slot") {
    let parent: BaseNode = at.parent;
    // Only the part itself can make one. In a box of the part, it is moved there.
    while (parent.type !== "COMPONENT") parent = parent.parent!;
    return parent.createSlot();
  }
  if (layer.kind === "copy") return original(walk, layer.of!, layer.look!).createInstance();
  if (layer.kind === "shape") return imported(layer, at.key);
  if (layer.kind === "text") {
    const t = figma.createText();
    const from = layer.style ? walk.kit.textStyles.find((s) => s.key === layer.style)!.fields : layer.fields;
    // The font first: words can only be written in one that is loaded, and a new text is in Figma's own.
    t.fontName = walk.font(String(from.fontFamily.value), Number(from.fontWeight.value)).font;
    t.characters = layer.words ?? "";
    return t;
  }
  if (!laid(layer)) return figma.createRectangle();
  const f = figma.createFrame();
  f.layoutMode = "HORIZONTAL";
  return f;
}

/** What the code says of a layer that is no copy. */
function settingsOf(walk: Walk, layer: Layer, node: SceneNode, key: string): Setting[] {
  if (layer.kind === "text") return textSettings(walk, layer, node as TextNode);
  if (layer.kind === "shape") return shapeSettings(walk, layer, node as FrameNode, key);
  const n = node as Frame | RectangleNode;
  // What takes room comes before the sizes: a box is never smaller than its padding and its line, nor gets smaller again with them.
  return [...(laid(layer) ? layoutSettings(walk, layer.fields, n as Frame) : []), ...paintSettings(walk, layer, n), ...sizeSettings(walk, layer, n), ...finishSettings(walk, layer, n), ...(layer.place === "outside" ? ringSettings(layer, n) : []), ...(layer.kind === "slot" ? [slotSetting(walk, node as SlotNode, layer.prop!)] : [])];
}

type Way = "layoutSizingHorizontal" | "layoutSizingVertical";
/**
 * How a layer resizes. One that is hidden says that it has a size of its own where it fills its row, and hidden words say
 * so whatever they do. What it does once it is shown is then told by the names Figma had for it before.
 */
function resizes(n: Shaped | TextNode | InstanceNode, way: Way): FrameNode[Way] {
  if (n.visible || n[way] !== "FIXED") return n[way];
  if (!isNoRow(n.parent) && n.layoutPositioning !== "ABSOLUTE") {
    const along = (n.parent as Frame).layoutMode === "HORIZONTAL" ? "layoutSizingHorizontal" : "layoutSizingVertical";
    if (way === along ? n.layoutGrow === 1 : n.layoutAlign === "STRETCH") return "FILL";
  }
  const hugs = n.type === "TEXT" && (n.textAutoResize === "WIDTH_AND_HEIGHT" || (n.textAutoResize === "HEIGHT" && way === "layoutSizingVertical"));
  return hugs ? "HUG" : "FIXED";
}
/** What fills its row goes on doing so, whatever size it is given out of sight, until it is told that it has one of its own. */
function free(n: Shaped | TextNode | InstanceNode, way: Way) {
  if (resizes(n, way) === "FILL") n[way] = "FIXED";
}

/** What a field of a layer holds, tied or plain, whichever of Figma's fields it is kept in. */
function heldBy(walk: Walk, node: SceneNode, fields: readonly string[]): Held {
  const bound = ((node as FrameNode).boundVariables ?? {}) as Record<string, VariableAlias | VariableAlias[] | undefined>;
  const values = fields.map((f): One => {
    const b = bound[f];
    const tie = Array.isArray(b) ? b[0] : b;
    if (tie) return tieTo(walk, tie.id);
    const v = f.startsWith("layoutSizing") ? resizes(node as Shaped, f as Way) : (node as unknown as Record<string, unknown>)[f];
    return v === undefined ? null : single(v);
  });
  return asOne(values);
}
/** Several values as one, where they are all the same. */
const asOne = (values: One[]): Held => (values.every((v) => JSON.stringify(v) === JSON.stringify(values[0])) ? values[0] : values);

/** A setting for a field that can be tied to a variable. Without a value in the kit, it holds what Figma starts with. */
function tieable(walk: Walk, node: SceneNode, field: string, v: Value<string | number> | undefined, start: Held, write: (n: number | null) => void, into: readonly string[] = [field]): Setting {
  const n = node as FrameNode;
  return {
    field,
    want: v ? (v.tie ? { tie: v.tie } : v.value) : start,
    why: reason(v),
    now: () => heldBy(walk, node, into),
    // The code may have given all of them one value until now, or each its own.
    before: (last) => (into.length > 1 ? (into.every((f) => f in last) ? asOne(into.map((f) => last[f] as One)) : undefined) : last[TOGETHER[field]]),
    set: () => {
      if (v?.tie) return into.forEach((f) => n.setBoundVariable(f as VariableBindableNodeField, walk.variables.get(v.tie)!));
      const bound = (n.boundVariables ?? {}) as Record<string, unknown>;
      for (const f of into) if (bound[f]) n.setBoundVariable(f as VariableBindableNodeField, null);
      write(v ? Number(v.value) : (start as number | null));
    },
  };
}

/** Whether a box that is a row in the code is none in the file: someone took its auto layout off, or made it a grid. */
const isNoRow = (n: BaseNode | null) => !n || !("layoutMode" in n) || !["HORIZONTAL", "VERTICAL"].includes(n.layoutMode);

function layoutSettings(walk: Walk, fields: Fields, n: Frame): Setting[] {
  const word = (field: "layoutMode" | "primaryAxisAlignItems" | "counterAxisAlignItems", start: string): Setting => ({
    field,
    want: fields[field]?.value ?? start,
    // Only words side by side stand on one line.
    ...(fields[field]?.value === "BASELINE" ? { on: ["layoutMode"] } : {}),
    now: () => n[field],
    set: () => void ((n as unknown as Record<string, unknown>)[field] = fields[field]?.value ?? start),
  });
  const yes = (field: "clipsContent" | "strokesIncludedInLayout", want: boolean): Setting => ({ field, want, now: () => n[field], set: () => void (n[field] = want) });
  return [
    word("layoutMode", "HORIZONTAL"),
    word("primaryAxisAlignItems", "MIN"),
    word("counterAxisAlignItems", "MIN"),
    yes("clipsContent", fields.overflow?.value === "HIDDEN"),
    // A line that says which side it lies on is a shadow in the code, which takes no room.
    yes("strokesIncludedInLayout", !fields.strokeAlign),
    ...(["paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing"] as const).map((f) => tieable(walk, n, f, fields[f], 0, (v) => void (n[f] = v ?? 0))),
    // Without its row nothing in it can be drawn. That goes back, and with it what went when it was taken off.
  ].map((s) => ({ ...s, needed: () => isNoRow(n) }));
}

// Resizing fixes each size that changes. Figma refuses a size of nothing, which an empty row has: that one changes too, and
// goes back to what it was.
const some = (size: number) => Math.max(size, 0.01);
function wide(n: Shaped | InstanceNode, v: number) {
  const down = resizes(n, "layoutSizingVertical");
  free(n, "layoutSizingHorizontal");
  n.resize(some(v), some(n.height));
  if (down !== "FIXED") n.layoutSizingVertical = down;
}
function tall(n: Shaped | InstanceNode, v: number) {
  const across = resizes(n, "layoutSizingHorizontal");
  free(n, "layoutSizingVertical");
  n.resize(some(n.width), some(v));
  if (across !== "FIXED") n.layoutSizingHorizontal = across;
}

/** The two ways a layer resizes, each with the size it is about, and what gives a layer that. */
const SIZED = [["layoutSizingHorizontal", "width", wide], ["layoutSizingVertical", "height", tall]] as const;

/** Whether a layer out of the row keeps its distance from both sides, across or down: they then make its size. */
const spans = (fields: Fields, down = false) => Boolean(down ? fields.top && fields.bottom : fields.left && fields.right);

type Size = "width" | "height";
/** The number a size is given: a token's as the file has it. None for a token that isn't the code's. */
function numberOf(walk: Walk, n: SceneNode, v: Held): number | null {
  const is = isTie(v) ? walk.variables.get(v.tie)?.resolveForConsumer(n).value : v;
  return typeof is === "number" ? is : null;
}
/** What Figma makes of a size: held between its least and its most, and never less than a row's own padding and line take. */
function fitted(n: Shaped | TextNode | InstanceNode, size: Size, to: number): number {
  const [least, most, sides] = size === "width" ? [n.minWidth, n.maxWidth, ["Left", "Right"] as const] : [n.minHeight, n.maxHeight, ["Top", "Bottom"] as const];
  const row = "paddingLeft" in n && !isNoRow(n) ? n : null;
  const lined = row?.strokesIncludedInLayout && row.strokeAlign === "INSIDE" && row.strokes.some((s) => s.visible !== false);
  const room = row ? sides.reduce((sum, side) => sum + row[`padding${side}`] + (lined ? row[`stroke${side}Weight`] : 0), 0) : 0;
  return Math.max(room, Math.min(most ?? Infinity, Math.max(least ?? 0, to)));
}
/**
 * Whether Figma alone made a layer's size of what it was given: for more padding, a thicker line or another least it is
 * larger for good, and no longer tied. Tied, it can be as large as an older padding held it.
 */
function isHeld(walk: Walk, n: Shaped | TextNode | InstanceNode, size: Size, was: Held): boolean {
  const [is, of] = [heldBy(walk, n, [size]), numberOf(walk, n, was)];
  return isTie(is) ? same(is, was) : of !== null && same(is, fitted(n, size, of));
}

/** A size the code gives. What fills its row has none of its own, also while it is hidden and says one. */
function sizeOf(walk: Walk, n: Shaped | TextNode, size: Size, way: Way, value: Value<number | string>, put: (v: number) => void): Setting {
  const its = tieable(walk, n, size, value, null, (v) => put(v!));
  return {
    ...its,
    now: () => {
      const is = heldBy(walk, n, [size]);
      if (resizes(n, way) === "FILL") return "fill container";
      const of = numberOf(walk, n, is);
      if (isTie(is)) return of === null || same(n[size], fitted(n, size, of)) ? is : n[size];
      // It has the code's where it is as near to that as it can be.
      return isTie(its.want) || !same(is, fitted(n, size, Number(its.want))) ? is : its.want;
    },
    since: (last, now) => (isHeld(walk, n, size, last) ? now : last),
    set: () => {
      // Tied to it already, but held larger since: Figma asks for its value again as it is tied anew.
      if (same(heldBy(walk, n, [size]), its.want) && isTie(its.want)) n.setBoundVariable(size, null);
      return its.set();
    },
  };
}

function sizeSettings(walk: Walk, layer: Layer, n: Shaped): Setting[] {
  const { fields } = layer;
  const settings: Setting[] = [];
  // What holds a size first: Figma keeps what an older least or most makes of it.
  for (const f of ["minWidth", "maxWidth", "minHeight", "maxHeight"] as const) {
    if (laid(layer) || fields[f] || n[f] !== null) settings.push(tieable(walk, n, f, fields[f], null, (v) => void (n[f] = v)));
  }
  // One that someone lets hug or fill has no size of its own. Where the code gives one for the first time, there may be
  // someone's already: then the box doesn't hug or fill as it did.
  for (const [sizing, size, set] of SIZED) {
    if (fields[size]) settings.push({ ...sizeOf(walk, n, size, sizing, fields[size], (v) => set(n, v)), on: [sizing],
      before: (last) => (resizes(n, sizing) === "FIXED" ? { HUG: "hug contents", FILL: "fill container" }[String(last[sizing])] : undefined) });
  }
  const fill = fields.layoutSizingHorizontal?.value as "FILL" | undefined;
  if (laid(layer) || fill) {
    const across = fill ?? (fields.width || spans(fields) ? "FIXED" : "HUG");
    const down = (fields.layoutSizingVertical?.value as "FILL" | undefined) ?? (fields.height || spans(fields, true) ? "FIXED" : "HUG");
    const last = had(n);
    const way = (field: Way, size: Size, want: "FIXED" | "HUG" | "FILL"): Setting => ({
      field,
      want,
      ...(want === "FILL" ? { on: ["place"] } : {}),
      // What fills or hugs stops when the row it is in, or is, is taken off, and goes on when that is put back.
      needed: () => (laid(layer) && isNoRow(n)) || (want === "FILL" && isNoRow(n.parent)),
      // One that the code lets hug or fill from now on may have a size that someone gave it.
      since: (was) => (want !== "FIXED" && was === "FIXED" && size in last && !same(heldBy(walk, n, [size]), last[size]) && !isHeld(walk, n, size, last[size]) ? say(last[size]) : was),
      // A size the code gives fixes its side, so that it is all there is to say.
      now: () => {
        const is = resizes(n, field);
        return is === (last[field] ?? is) && settings.some((s) => s.field === size && !same(s.now() as Held, s.want)) ? "FIXED" : is;
      },
      set: () => {
        n[field] = want;
        // That fixes it as large as it is by then, which another way of its row can have changed.
        if (want === "FIXED" && !isYours(walk, n, size)) return settings.find((s) => s.field === size)?.set();
      },
      along: (now) => (now === "FIXED" ? { [size]: heldBy(walk, n, [size]) } : {}),
    });
    settings.push(way("layoutSizingHorizontal", "width", across));
    if (laid(layer)) settings.push(way("layoutSizingVertical", "height", down));
  }
  return settings;
}

/** What a box is filled with, and its own line: what that is painted with, the side it lies on, and how wide it is. */
function paintSettings(walk: Walk, layer: Layer, n: Frame | RectangleNode): Setting[] {
  const { fields } = layer;
  const fill = paintSetting(walk, n, "fills", layer.fills ?? []);
  const lined = Boolean(layer.strokes?.length);
  const line: Setting = { ...paintSetting(walk, n, "strokes", layer.strokes ?? []), along: (): Record<string, Held> => (lined ? {} : { strokeAlign: n.strokeAlign, strokeWeight: heldBy(walk, n, SIDES) }) };
  if (!lined) return [fill, line];
  const side = (fields.strokeAlign?.value ?? "INSIDE") as "INSIDE" | "OUTSIDE";
  return [
    fill,
    line,
    { field: "strokeAlign", want: side, why: reason(fields.strokeAlign), now: () => n.strokeAlign, set: () => void (n.strokeAlign = side) },
    ...(SIDES.some((s) => fields[s]) ? SIDES.map((s) => sideWidth(walk, layer, n, s)) : [lineWidth(walk, layer, n)]),
  ];
}

/** The shadows of a box, its corners, and how see-through it is. */
function finishSettings(walk: Walk, layer: Layer, n: Frame | RectangleNode): Setting[] {
  const { fields } = layer;
  const settings = [shadowSetting(walk, n, layer.shadows ?? [])];
  if (CORNERS.some((c) => fields[c])) for (const c of CORNERS) settings.push(tieable(walk, n, c, fields[c], 0, (v) => void (n[c] = v ?? 0)));
  else settings.push(tieable(walk, n, "cornerRadius", fields.cornerRadius, 0, (v) => void (n.cornerRadius = v ?? 0), CORNERS));
  const smooth = Number(fields.cornerSmoothing?.value ?? 0);
  settings.push({ field: "cornerSmoothing", want: smooth, why: reason(fields.cornerSmoothing), now: () => n.cornerSmoothing, set: () => void (n.cornerSmoothing = smooth) });
  settings.push(tieable(walk, n, "opacity", fields.opacity, 1, (v) => void (n.opacity = v ?? 1)));
  return settings;
}

/** One side of a line. The first that is given a width takes the others theirs, unless the line was given one all round. */
function sideWidth(walk: Walk, layer: Layer, n: Frame | RectangleNode, side: (typeof SIDES)[number]): Setting {
  const its = tieable(walk, n, side, layer.fields[side], 0, (v) => void (n[side] = v ?? 0));
  return { ...its, set: () => {
    const [all, ties] = [n.strokeWeight, n.boundVariables ?? {}];
    if (typeof all === "number" && !SIDES.some((s) => ties[s])) n.strokeWeight = all;
    return its.set();
  } };
}
const lineWidth = (walk: Walk, layer: Layer, n: Shaped) => tieable(walk, n, "strokeWeight", layer.fields.strokeWeight, 1, (v) => void (n.strokeWeight = v ?? 1), n.type === "VECTOR" ? undefined : SIDES);

/** What a layer out of the row keeps its distance from as what holds it grows, across and down. */
const pinSetting = (n: Frame, horizontal: ConstraintType, vertical: ConstraintType): Setting => ({
  field: "constraints",
  on: ["place"],
  want: `${horizontal} ${vertical}`,
  now: () => `${n.constraints.horizontal} ${n.constraints.vertical}`,
  set: () => void (n.constraints = { horizontal, vertical }),
});

/** Whether a layer is turned over, across or down. Its place is at its other end then. */
const isTurned = (n: Frame | RectangleNode, at: "x" | "y") => (at === "x" ? n.relativeTransform[0][0] : n.relativeTransform[1][1]) < 0;
/** Where a layer starts, across or down, and what puts it there. */
const startOf = (n: Frame | RectangleNode, at: "x" | "y") => n[at] - (isTurned(n, at) ? n[at === "x" ? "width" : "height"] : 0);
const startAt = (n: Frame | RectangleNode, at: "x" | "y", to: number) => void (n[at] = to + (isTurned(n, at) ? n[at === "x" ? "width" : "height"] : 0));
/**
 * Figma turns a layer that keeps to both sides over, for good, as soon as its box has less room than the two distances,
 * if only while the words in it are changed. That is nobody's doing, and is put right before its place is.
 */
const uprightSetting = (n: Frame | RectangleNode, ways: readonly ("x" | "y")[]): Setting => ({
  field: "way up",
  want: "upright",
  on: ["place"],
  now: () => (ways.some((at) => isTurned(n, at)) ? "turned over" : "upright"),
  since: (_, now) => now,
  set: () => {
    const [x, y] = [startOf(n, "x"), startOf(n, "y")];
    n.relativeTransform = [[1, 0, x], [0, 1, y]];
  },
});

const WAYS = [
  { at: "x", size: "width", near: "left", far: "right", middle: "middleX", says: "middle, across", resize: wide, sizing: ["layoutSizingHorizontal", "textAutoResize"] },
  { at: "y", size: "height", near: "top", far: "bottom", middle: "middleY", says: "middle, down", resize: tall, sizing: ["layoutSizingVertical"] },
] as const;

/** A layer out of the row: as far from the sides it keeps to, or from the middle, as the code has it, whatever the size of either. */
function placeSettings(walk: Walk, layer: Layer, n: Frame): Setting[] {
  const { fields } = layer;
  const [across, down] = WAYS.map(({ near, far, middle }): ConstraintType => (fields[middle] ? "CENTER" : !fields[far] ? "MIN" : fields[near] ? "STRETCH" : "MAX"));
  const both = ([["x", across], ["y", down]] as const).flatMap(([at, to]) => (to === "STRETCH" ? [at] : []));
  return [rowSetting(n, false), pinSetting(n, across, down), ...(both.length ? [uprightSetting(n, both)] : []), ...WAYS.flatMap(({ at, size, near, far, middle, says, resize, sizing }): Setting[] => {
    const left = () => (n.parent as Frame)[size] - n[size];
    const [a, b, c] = [near, far, middle].map((f) => fields[f] && Number(fields[f].value));
    // Kept to both sides it is as large as they leave it, if nobody gave it a size of another kind.
    const spans = a !== undefined && b !== undefined && !sizing.some((f) => isYours(walk, n, f));
    /** How far it is from the far side: as the code has it where it is as small, or as large, as it may be, and that is why it isn't. */
    const beyond = (x: number) => {
      const [is, least, most] = [left() - x, n[size === "width" ? "minWidth" : "minHeight"], n[size === "width" ? "maxWidth" : "maxHeight"]];
      return spans && ((is < b && same(n[size], some(least ?? 0))) || (is > b && same(n[size], most))) ? b : is;
    };
    const grow = (to: number) => {
      const words = n as unknown as TextNode;
      const how = words.type === "TEXT" && words.textAutoResize;
      resize(n, to);
      // Words that are cut short keep their height to themselves as they are resized, and would be whole if they were told to.
      if (how && words.textAutoResize !== how) words.textAutoResize = how;
    };
    /** Where it was put last, had it been this large then, and whichever side the code kept it to. */
    const put = (last: Record<string, Held>, its = n[size]) => {
      const [x, y, z] = [near, far, says].map((side) => last[`distance from the ${side}`] as number | undefined);
      const room = (n.parent as Frame)[size] - its;
      return x ?? (y !== undefined ? room - y : z === undefined ? undefined : room / 2 + z);
    };
    const known = `${size} as put`;
    /**
     * Whether it stands where growing by itself puts it, whichever side it is kept to: words from the side they are lined up
     * with, by whole points where that is their middle, and anything else from where it starts. Then nobody moved it.
     */
    const grew = () => {
      const [last, words] = [had(n), n as unknown as TextNode];
      const its = last[known];
      if (typeof its !== "number" || (a !== undefined && b !== undefined) || [size, ...sizing].some((f) => isYours(walk, n, f))) return false;
      const lined: string | false = words.type === "TEXT" && (at === "x" ? words.textAlignHorizontal : words.textAlignVertical);
      const before = lined === "CENTER" ? 0.5 : lined === "RIGHT" || lined === "BOTTOM" ? 1 : 0;
      return same(startOf(n, at), put(last, its)! - before * (n[size] - its), 0.51);
    };
    /** One distance: how it is told from where the layer starts, and what gives it that alone. */
    const from = (want: number | undefined, v: Value<unknown> | undefined, side: string, is: (at: number) => number, set: () => void, on: readonly string[] = []): Setting[] =>
      want === undefined ? [] : [{ field: `distance from the ${side}`, want, why: reason(v), on: ["place", ...on], now: () => is(startOf(n, at)), before: (last) => { const x = put(last); return x === undefined ? undefined : is(x); }, since: (was, now) => (!same(now, was, 0.5) && grew() ? now : was), set, within: 0.5 }];
    return [
      ...from(a, fields[near], near, (x) => x, () => {
        if (spans) grow(startOf(n, at) + n[size] - a!);
        startAt(n, at, a!);
      }),
      ...from(b, fields[far], far, beyond, () => (spans ? grow((n.parent as Frame)[size] - startOf(n, at) - b!) : startAt(n, at, left() - b!)), a === undefined ? [] : sizing),
      ...from(c, fields[middle], says, (x) => x - left() / 2, () => startAt(n, at, left() / 2 + c!)),
      { field: known, get want() { return n[size]; }, now: () => n[size], set: () => {} },
    ];
  })];
}

/** The keyboard's ring: outside its part by its distance and its own line, and as wide as the part whatever its words. */
function ringSettings(layer: Layer, n: Frame | RectangleNode): Setting[] {
  // Its line as it is: a thicker one in the code comes with a larger ring, and moves nothing until then.
  const line = () => (typeof n.strokeWeight === "number" ? n.strokeWeight : Number(layer.fields.strokeWeight.value));
  const was = had(n).line;
  const up = () => n.parent as Frame;
  const both = (a: number, b: number): Held => (Math.abs(a - b) <= 0.02 ? a : [a, b]);
  const away = (field: "insetX" | "insetY", at: "x" | "y", size: "width" | "height"): Setting => {
    // One inside its part goes no deeper than the middle, as in a browser.
    const want = () => Math.max(Number(layer.fields[field].value), -up()[size] / 2);
    return {
      field,
      want: want(),
      why: layer.fields[field].plain,
      on: ["place"],
      // Its line lies within the distance. Someone who makes that thicker, or its token, didn't move the ring.
      since: (last) => (typeof last === "number" && typeof was === "number" ? last + was - line() : last),
      now: () => both(-startOf(n, at) - line(), n[size] + startOf(n, at) - up()[size] - line()),
      set: () => {
        const out = want() + line();
        const to = { width: n.width, height: n.height, [size]: up()[size] + 2 * out };
        n.resize(to.width, to.height);
        startAt(n, at, -out);
      },
    };
  };
  return [rowSetting(n as Frame, false), pinSetting(n as Frame, "STRETCH", "STRETCH"), uprightSetting(n, ["x", "y"]), away("insetX", "x", "width"), away("insetY", "y", "height"), { field: "line", get want() { return line(); }, now: line, set: () => {} }];
}

function shapeSettings(walk: Walk, layer: Layer, n: FrameNode, key: string): Setting[] {
  return [
    // A part can be a drawing itself, whose pieces stand where they are drawn.
    { field: "layoutMode", want: "NONE", needed: () => true, now: () => n.layoutMode, set: () => void (n.layoutMode = "NONE") },
    // Its size first: a drawing comes at the size it is shown, and one that is in its frame already grows with that.
    ...sizeSettings(walk, layer, n),
    { field: "drawing", want: digest(layer), now: () => drawnFrom(n, key), set: () => redraw(n, layer, key), says: "is new" },
    paintSetting(walk, n, "fills", []),
    { field: "clipsContent", want: false, now: () => n.clipsContent, set: () => void (n.clipsContent = false) },
    tieable(walk, n, "opacity", layer.fields.opacity, 1, (v) => void (n.opacity = v ?? 1)),
  ];
}

/** A drawing's own lines and fills. A piece that came without one has none in the code either, whoever gave it one since. */
function lineSettings(walk: Walk, layer: Layer, v: VectorNode): Setting[] {
  if (painted(layer)) return [];
  const came = (field: "fills" | "strokes") => !same(had(v)[field] ?? shownOf(v[field]).map((p) => p.type), []);
  return [
    paintSetting(walk, v, "fills", came("fills") ? (layer.fills ?? []) : []),
    paintSetting(walk, v, "strokes", came("strokes") ? (layer.strokes ?? []) : []),
    ...(came("strokes") ? [lineWidth(walk, layer, v)] : []),
  ];
}

/**
 * An underline, how far below and how thick it is, as a text style or a text has them. Figma's types leave the last two out
 * of a style, which has them all the same, and of a line through the words, which has neither.
 */
export function underlineSettings(n: TextNode | TextStyle, fields: Fields, own: Fields = fields): Setting[] {
  const t = n as TextNode;
  const line = (fields.textDecoration?.value ?? "NONE") as TextDecoration;
  const KINDS = [["underlineDistance", "textDecorationOffset"], ["underlineThickness", "textDecorationThickness"]] as const;
  const is = (f: (typeof KINDS)[number][1]): One => {
    const has = t[f];
    if (typeof has === "symbol") return single(has);
    return !has || has.unit === "AUTO" ? "Figma's own" : has.unit === "PIXELS" ? has.value : `${has.value}%`;
  };
  const settings: Setting[] = [{
    field: "textDecoration", want: line, why: reason(own.textDecoration), now: () => single(t.textDecoration), set: () => void (t.textDecoration = line),
    along: (now) => Object.fromEntries(now === "UNDERLINE" && line !== now ? KINDS.map(([field, f]) => [field, is(f)]).filter(([, v]) => v !== "Figma's own") : []),
  }];
  if (line !== "UNDERLINE") return settings;
  for (const [field, f] of KINDS) {
    const value = fields[f] && Number(fields[f].value);
    settings.push({
      field,
      want: value ?? "Figma's own",
      why: reason(own[f]),
      // Figma takes neither where someone took the underline off.
      on: ["textDecoration"],
      now: () => is(f),
      set: () => void (t[f] = value === undefined ? { unit: "AUTO" } : { unit: "PIXELS", value }),
    });
  }
  return settings;
}

/** What Figma takes off words that get another style, by the settings that say whose it is: an underline is all theirs where the line itself is. */
const OWN = { textDecoration: ["textDecoration"], textDecorationOffset: ["underlineDistance", "textDecoration"], textDecorationThickness: ["underlineThickness", "textDecoration"] };
/** Does something to words that brings an underline of its own, and gives them back what someone made of theirs. */
export async function keepingTheirs(walk: Walk, texts: readonly TextNode[], set: () => void | Promise<unknown>) {
  const was = texts.flatMap((n) => {
    const own = n as unknown as Record<string, unknown>;
    return Object.entries(OWN).flatMap(([f, by]) => (by.some((field) => isYours(walk, n, field)) && typeof own[f] !== "symbol" ? [{ own, f, v: own[f] }] : []));
  });
  await set();
  for (const { own, f, v } of was) if (v !== null) own[f] = v;
}

/** Words that are a look's own from now on: what they had with their part's property went with it. */
export const ownWords = (walk: Walk, layer: Layer, n: TextNode, label: string) => settle(walk, n, label, keyOf(n), textSettings(walk, layer, n), true);

function textSettings(walk: Walk, layer: Layer, n: TextNode): Setting[] {
  const { fields } = layer;
  const settings: Setting[] = [];
  if (layer.style) {
    const style = layer.style;
    settings.push({ field: "textStyle", want: { tie: style }, now: () => styleOf(walk, n), set: () => keepingTheirs(walk, [n], () => n.setTextStyleIdAsync(walk.styles.get(style)!.id)), along: (now) => (walk.styles.has(tiesIn(now)[0]) ? {} : lettersOf(walk, n)) });
  }
  // The stamp says what was drawn last, whatever someone wrote there.
  if (layer.prop === undefined) settings.push({ field: "characters", want: layer.words ?? "", ...(keyOf(n) === "stamp" ? { needed: () => true } : {}), now: () => n.characters, set: () => void (n.characters = layer.words ?? "") });
  settings.push(paintSetting(walk, n, "fills", layer.fills ?? []), tieable(walk, n, "opacity", fields.opacity, 1, (v) => void (n.opacity = v ?? 1)));
  // The page's own words are in no text style. In one that someone gave them, they are set as that says.
  const bare: Setting = { field: "textStyle", want: "none", before: () => "none", now: () => (n.textStyleId ? styleOf(walk, n) : "none"), set: () => n.setTextStyleIdAsync("") };
  if (!layer.style) settings.push(bare, fontSetting(walk, fields, n));
  if (fields.fontSize) settings.push({ field: "fontSize", want: fields.fontSize.value, on: ["textStyle"], now: () => single(n.fontSize), set: () => void (n.fontSize = Number(fields.fontSize.value)) });
  const styled = walk.kit.textStyles.find((s) => s.key === layer.style)?.fields;
  const its = () => walk.styles.get(walk.keys.get(String(n.textStyleId)) ?? "");
  // Words with no line of their own are right when they show that of the style they are in. A style still to be given
  // brings its own, but for what someone made of words whose style they deleted.
  const underline = underlineSettings(n, { ...styled, ...fields } as Fields, fields).map((s, i): Setting => (!layer.style ? { ...s, on: ["textStyle"] } : fields.textDecoration ? s : { ...s, now: () => {
    if (isOld(styleOf(walk, n))) return s.now();
    const style = its();
    return !style || same(s.now() as Held, underlineSettings(style, styled as Fields)[i].now() as Held) ? s.want : s.now();
  } }));
  // Figma keeps the underline of words that come from a property with the property, for every look at once. So it is put
  // right there, and one that a look's words had before they came from it can't stay.
  const part = walk.tops.get(keyOf(n).split("/")[0]) as ComponentSetNode | undefined;
  const isOn = () => reaches(n) !== null && reaches(n) === (part && propertyOf(walk, part, layer.prop!));
  settings.push(...(layer.prop === undefined ? underline : underline.map((s) => ({ ...s, needed: () => !isOn(), set: () => void walk.underlined.add(n.id) }))));
  // Their room first: Figma stops cutting words short when it is told how they take it.
  settings.push(...roomSettings(walk, fields, n));
  const cut = fields.textTruncation ? "ENDING" : "DISABLED";
  const lines = fields.textTruncation ? Number(fields.maxLines?.value ?? 1) : null;
  const short: Setting[] = [
    { field: "textTruncation", want: cut, why: reason(fields.textTruncation), now: () => n.textTruncation, set: () => void (n.textTruncation = cut) },
    // Words that someone gave a size of their own have as many lines as go in it.
    { field: "maxLines", want: lines, on: ["textAutoResize"], now: () => n.maxLines, set: () => void (n.maxLines = lines) },
  ];
  // Only a text that is cut short has a number of lines.
  return [...settings, ...(lines ? short : short.reverse())];
}

/** The kit's text style with the boldest font. */
export const boldest = ({ textStyles }: Kit) => textStyles.reduce((a, b) => (Number(b.fields.fontWeight.value) > Number(a.fields.fontWeight.value) ? b : a));

/** Words in no text style are the page's own headings, in the kit's boldest font. It changes with that style, which is said there. */
function fontSetting(walk: Walk, { fontFamily, fontWeight }: Fields, n: TextNode): Setting {
  const { font } = walk.font(String(fontFamily.value), Number(fontWeight.value));
  return {
    field: "fontName",
    want: calledFont(font),
    goes: { key: boldest(walk.kit).key, label: "The page's headings" },
    on: ["textStyle"],
    now: () => (typeof n.fontName === "symbol" ? single(n.fontName) : calledFont(n.fontName)),
    set: () => void (n.fontName = font),
  };
}

/** The room words have: as wide as they are, or a width, given or the row's, where they break into lines. */
function roomSettings(walk: Walk, fields: Fields, n: TextNode): Setting[] {
  const fill = fields.layoutSizingHorizontal?.value === "FILL";
  const breaks = fill || Boolean(fields.width) || spans(fields);
  const how = breaks ? "HEIGHT" : "WIDTH_AND_HEIGHT";
  const side = String(fields.textAlignHorizontal?.value ?? "LEFT") as TextNode["textAlignHorizontal"];
  const settings: Setting[] = [
    { field: "textAlignHorizontal", want: side, now: () => n.textAlignHorizontal, set: () => void (n.textAlignHorizontal = side) },
    { field: "textAutoResize", want: how, now: () => (resizes(n, "layoutSizingVertical") === "FILL" ? "NONE" : n.textAutoResize), set: () => {
      // Those that fill their row down are as high as it, whatever they are told, and hidden ones don't say so.
      free(n, "layoutSizingVertical");
      if (!fill) free(n, "layoutSizingHorizontal");
      // Words as wide as they are keep the tie of the width they had, and would have that again when its variable changes.
      if (!fields.width && n.boundVariables?.width) n.setBoundVariable("width", null);
      n.textAutoResize = how;
    }, along: (now) => (now === "WIDTH_AND_HEIGHT" || breaks ? {} : { width: n.width, ...(now === "HEIGHT" ? {} : { height: n.height }) }) },
  ];
  // Resizing fixes both sizes; the words then make the height again.
  if (fields.width) {
    const width = sizeOf(walk, n, "width", "layoutSizingHorizontal", fields.width, (v) => n.resize(some(v), some(n.height)));
    // One that someone made as wide as its words has none of its own, and one that was so until now may have theirs.
    settings.unshift({ ...width, ...(n.textAutoResize === "WIDTH_AND_HEIGHT" ? { on: ["textAutoResize"] } : { before: (last) => (last.textAutoResize === "WIDTH_AND_HEIGHT" ? "auto width" : undefined) }), set: () => {
      free(n, "layoutSizingHorizontal");
      return width.set();
    } });
  }
  if (fill) settings.push({ field: "layoutSizingHorizontal", want: "FILL", on: ["place"], needed: () => isNoRow(n.parent), now: () => resizes(n, "layoutSizingHorizontal"), set: () => {
    const is = n.textAutoResize;
    n.layoutSizingHorizontal = "FILL";
    // With that, hidden words are given a height of their own.
    if (is === "HEIGHT" && n.textAutoResize !== is) n.textAutoResize = is;
  } });
  return settings;
}

/** A copy's properties. Figma can't say them for one that someone swapped for a part of their own with two looks alike. */
function propertiesOf(n: InstanceNode): InstanceNode["componentProperties"] {
  try {
    return n.componentProperties;
  } catch {
    return {};
  }
}

/** What a copy shows when it isn't a look of any of the code's parts. */
const NOT_OURS = "a part the code doesn't have";
/** What a copy has where nobody gave it anything of its own. */
const ITS = "the part's own";
/** What someone can give a copy a value of its own in: Figma's fields, those that go by one name together. What takes room comes before its sizes, as in a box. */
const OF_A_COPY: readonly (readonly string[])[] = [
  ...["primaryAxisAlignItems", "counterAxisAlignItems", "clipsContent", "strokesIncludedInLayout", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing", "fills", "strokes", "strokeAlign"].map((f) => [f]),
  SIDES, ["effects"], CORNERS, ...["cornerSmoothing", "opacity", "minWidth", "maxWidth", "minHeight", "maxHeight"].map((f) => [f]),
];
/** The variable a field is tied to. Those of paints and of shadows are theirs, and come with them. */
const tieOf = (it: InstanceNode | ComponentNode, f: string) => (it.boundVariables as Record<string, { id?: string } | undefined> | undefined)?.[f]?.id;
const variableOf = async (it: InstanceNode | ComponentNode, f: string) => {
  const tie = tieOf(it, f);
  return tie ? await figma.variables.getVariableByIdAsync(tie) : null;
};
/** Gives a copy a value in one of its fields, or a variable, which it is tied to then. */
function give(n: InstanceNode, f: string, value: unknown, tie: Variable | null) {
  if (tie || tieOf(n, f)) n.setBoundVariable(f as VariableBindableNodeField, tie);
  if (tie) return;
  const size = SIZED.find(([, it]) => it === f);
  if (size) size[2](n, value as number);
  else Object.assign(n, { [f]: value });
}
/** Whether a copy keeps what someone gave it in a field, which is said of that alone, of all sides or corners, or of the way it resizes. */
const keeps = (walk: Walk, n: InstanceNode, f: string) => [f, TOGETHER[f], SIZED.find(([, size]) => size === f)?.[0]].some((it) => it !== undefined && isYours(walk, n, it));
/**
 * What a copy has in these fields now, to be given it again where it lost that as its part was drawn, or to another look.
 * Nothing waits in between, as a Draw can be stopped there. What its part has too by then is over, and only a row has a
 * baseline.
 */
async function holding(walk: Walk, n: InstanceNode, fields: string[]) {
  const is = (it: InstanceNode | ComponentNode, f: string) => JSON.stringify([it[f as "opacity"], tieOf(it, f)]);
  const had: { f: string; was: string; value: unknown; tie: Variable | null }[] = [];
  for (const f of fields) had.push({ f, was: is(n, f), value: n[f as "opacity"], tie: await variableOf(n, f) });
  return (part: ComponentNode) => {
    for (const { f, was, value, tie } of n.removed ? [] : had) {
      const isOver = is(n, f) === is(part, f) && JSON.stringify(n[f as "opacity"]) === JSON.stringify(value);
      if (is(n, f) === was || isOver || !keeps(walk, n, f) || (value === "BASELINE" && n.layoutMode !== "HORIZONTAL")) continue;
      give(n, f, value, tie);
    }
  };
}
/**
 * What someone gave a copy that its part doesn't have, such as a colour or a padding. The code has no place for it: a copy
 * there is as its part is, which is what it was given each time.
 */
async function ownSettings(walk: Walk, n: InstanceNode): Promise<Setting[]> {
  const has = (it: InstanceNode | ComponentNode, into: readonly string[]): Held => {
    const [field] = into;
    if (field === "effects") return shadowSetting(walk, it, []).now() as Held;
    if (field === "fills" || field === "strokes") return paintSetting(walk, it, field, []).now() as Held;
    return heldBy(walk, it, into);
  };
  /** Whether it has what its part has. Where the token of that was deleted, it has none either, unless someone gave it another. */
  const isIts = (is: Held, its: Held) => same(is, its) && isOld(is) === isOld(its);
  let main: ComponentNode | null = null;
  /** Its part. As it is drawn it is asked for once the copy has its look. */
  const part = async () => (main ??= await n.getMainComponentAsync())!;
  if (!walk.write && !(await part())) return [];
  // As it is drawn everything is looked at again. What a copy was given once stays its own in Figma, also where that is as
  // in its part, and then it doesn't change with its part.
  const own = OF_A_COPY.flatMap((into) => {
    const its = into.filter((f) => walk.write || !isIts(has(n, [f]), has(main!, [f])));
    return (walk.write ? isYours(walk, n, TOGETHER[into[0]]) : its.length === into.length) ? [into] : its.map((f) => [f]);
  });
  if (!walk.write) {
    const sizes = SIZED.flatMap(([way, size]) => (resizes(n, way) === "FIXED" ? [size] : []));
    const again = await holding(walk, n, [...own.flat(), ...sizes]);
    walk.again.set(main!.id, [...(walk.again.get(main!.id) ?? []), () => again(main!)]);
  }
  return own.map((into): Setting => {
    let its: Held = null;
    return {
      field: into.length > 1 ? TOGETHER[into[0]] : into[0],
      want: ITS,
      always: ITS,
      // One tied to a token that someone deleted is nobody's change, as on any layer.
      since: (was, now) => (isOld(now) && same(now, its) ? now : was),
      now: async () => {
        its = has(await part(), into);
        const is = has(n, into);
        return isIts(is, its) ? ITS : is;
      },
      set: async () => {
        const from = await part();
        for (const f of into) give(n, f, from[f as "opacity"], await variableOf(from, f));
      },
    };
  });
}

/** What Figma calls what a copy itself can have of its own, where the list says it or it comes back by itself. */
const TOLD = /^(name|pluginData|boundVariables|layoutPositioning|width|height|m(in|ax)(Width|Height)|padding\w+|itemSpacing|clipsContent|fills|strokes|strokeAlign|str?oke\w*Weight|effects|corner\w+|\w+Radius|opacity|(primary|counter)Axis(AlignItems|SizingMode))$/;
/**
 * Lets a copy go of all that someone gave it, so that it follows its part again: with its part's values one by one it would
 * have those of its own. Its name, its notes and whether the slots the code fills in it show go with that, and come back.
 * What someone changed on a layer in it would go too, without a word: then it keeps what it has.
 */
function letGo(n: InstanceNode, fills: boolean, theirs: boolean, slots: readonly SlotNode[]) {
  const shows = new Map(slots.map((s) => [s.id, s.visible]));
  const own = n.overrides.flatMap((o): string[] => (o.id === n.id ? o.overriddenFields : shows.has(o.id) && o.overriddenFields.every((f) => f === "visible") ? [] : ["in it"]));
  const given = fills ? /^(name|pluginData|layoutPositioning|width|height|\w+SizingMode)$/ : /^(name|pluginData|layoutPositioning)$/;
  // Of its ties Figma says no more than that it has some.
  if (own.every((f) => given.test(f)) || ![...own, ...Object.keys(n.boundVariables ?? {})].every((f) => TOLD.test(f)) || (theirs && own.includes("width"))) return;
  const { name } = n;
  const notes = noted(n, "").map((k) => [k, note(n, k)] as const);
  // Figma would leave one that fills its row filling it, but a hidden one was seen to have forgotten that later on. Told not
  // to first, it is told to again after, and that lasts.
  if (n.layoutAlign === "STRETCH") n.layoutAlign = "INHERIT";
  if (n.layoutGrow) n.layoutGrow = 0;
  n.removeOverrides();
  n.name = name;
  for (const [k, v] of notes) if (note(n, k) !== v) keep(n, k, v);
  for (const s of slots) if (s.visible !== shows.get(s.id)) s.visible = !s.visible;
}

/** The look a copy was given, which can have another name in the code by now. */
const byNow = (walk: Walk) => (was: Held) => walk.renamed.get(String(was)) ?? was;
/**
 * How large a copy is in one way: as its part, or as the row it fills. As soon as one of its sizes is its own, Figma keeps
 * it as large as it is then, both ways and for good, whatever its part gets. So what it had as its part is noted with that:
 * a size it only kept is told by it from one that someone gave it.
 */
function copySize(walk: Walk, n: InstanceNode, way: Way, { want = PART, ...more }: Partial<Setting> = {}): Setting {
  const [, size, resize] = SIZED[way === "layoutSizingHorizontal" ? 0 : 1];
  /** A look that fills the set someone gave a layout is to its copies as large as it is there. */
  const how = (it: InstanceNode | ComponentNode) => (it.type === "COMPONENT" && resizes(it, way) === "FILL" ? "FIXED" : resizes(it, way));
  const has = (it: InstanceNode | ComponentNode): Held => (how(it) === "FIXED" ? heldBy(walk, it, [size]) : how(it));
  /** Whether it is as large as its part, but for what a padding, a line, a least or a most of its own makes of that. */
  const isAs = (part: ComponentNode) => {
    if (how(n) !== "FIXED" || how(part) !== "FIXED") return same(has(n), has(part));
    const to = fitted(n, size, part[size]);
    return same(n[size], to) && (!same(to, part[size]) || same(has(n), has(part)));
  };
  /** What its part has, as it was last read. */
  let its: Held = null;
  return {
    ...more,
    field: way,
    want,
    now: async () => {
      const part = await n.getMainComponentAsync();
      its = part && has(part);
      return part && isAs(part) ? PART : resizes(n, way);
    },
    since: (last, now) => {
      if (!Array.isArray(last)) return last;
      const [is, was] = [has(n), last[1]];
      const kept = same(is, was) || (typeof is === "number" && typeof was !== "number" && !same(its, was));
      return kept ? now : PART;
    },
    get notes(): Held {
      return want === PART ? [PART, has(n) as One] : want;
    },
    set: async () => {
      const part = want === PART ? await n.getMainComponentAsync() : null;
      const to = part ? how(part) : "FILL";
      if (resizes(n, way) !== to) n[way] = to;
      if (!part || to !== "FIXED") return;
      const tie = part.boundVariables?.[size];
      const v = tie ? await figma.variables.getVariableByIdAsync(tie.id) : null;
      // Tied to it already, but held larger since: Figma asks for its value again as it is tied anew.
      if (n.boundVariables?.[size]) n.setBoundVariable(size, null);
      if (v) n.setBoundVariable(size, v);
      else resize(n, part[size]);
    },
    along: (now): Record<string, Held> => (now === "FIXED" ? { [size]: heldBy(walk, n, [size]) } : {}),
  };
}

/** The properties of the part a copy is of. */
const propsOf = (walk: Walk, layer: Layer) => walk.kit.components.find((c) => c.key === layer.of)?.props ?? [];
/** A slot as the part a copy is of has it, in the copy's look. */
function slotOf(walk: Walk, copy: Layer, name: string): Layer | undefined {
  const find = (l: Layer): Layer | undefined => (l.kind === "slot" && l.prop === name ? l : (l.layers ?? []).map(find).find(Boolean));
  const tree = walk.kit.components.find((c) => c.key === copy.of)?.variants.find((v) => lookName(v.look) === lookName(copy.look!))?.tree;
  return tree && find(tree);
}
async function copySettings(walk: Walk, layer: Layer, n: InstanceNode): Promise<Setting[]> {
  const want = `${layer.of}/${lookName(layer.look!)}`;
  const set = walk.tops.get(layer.of!) as ComponentSetNode | undefined;
  const before = had(n);
  const id = (name: string) => (set && propertyOf(walk, set, name)) ?? "";
  const field = (name: string) => `property ${numberIn(id(name))}`;
  // Words the kit leaves out are the part's own, and follow it.
  const sets = { ...Object.fromEntries(propsOf(walk, layer).flatMap((p) => (p.kind === "TEXT" ? [[p.name, p.default!]] : []))), ...layer.set };
  const follows = (name: string, is: unknown) => layer.set?.[name] === undefined && is === set?.componentPropertyDefinitions[id(name)]?.defaultValue;
  // What someone typed in a copy whose part they deleted is under the old part's property, by the same name. It stays, and
  // is said, but in the examples, which are there to be typed in.
  const theirs = keyOf(n).startsWith("example/");
  const typed = Object.keys(sets).flatMap((name) => {
    const [old, is] = Object.entries(propertiesOf(n)).find(([p]) => p !== id(name) && p.split("#")[0] === name) ?? [];
    const was = `property ${numberIn(old ?? "")}`;
    return old && was in before && is!.value !== before[was] ? [{ name, field: was, is: is!.value as string }] : [];
  });
  const kept = (name: string) => typed.find((t) => t.name === name && (theirs || isYours(walk, n, t.field)))?.is;
  const { layoutSizingHorizontal: fill, left, right, top, bottom } = layer.fields;
  if (walk.write && walk.back) letGo(n, Boolean(fill), theirs, Object.keys(layer.slots ?? {}).flatMap((name) => slotIn(n, id(name)) ?? []));
  return [
    {
      field: "look",
      want,
      now: async () => {
        const main = await n.getMainComponentAsync();
        if (!main || main.id === lookFor(walk, layer.of!, layer.look!)?.id) return main && want;
        const shown = keyShown(walk, main);
        return shown === want ? "one that was deleted" : shown || NOT_OURS;
      },
      since: byNow(walk),
      needed: (now) => now === null || now === "one that was deleted",
      set: async () => {
        // Figma gives it the new look's wherever the two differ. What someone gave it stays.
        const sizes = SIZED.flatMap(([way, size]) => (resizes(n, way) === "FIXED" ? [size] : []));
        const again = await holding(walk, n, [...OF_A_COPY.flat(), ...sizes]);
        const to = original(walk, layer.of!, layer.look!);
        n.swapComponent(to);
        again(to);
      },
    },
    ...(await ownSettings(walk, n)),
    // One that keeps to both sides is as large as they leave it.
    ...(left && right ? [] : [copySize(walk, n, "layoutSizingHorizontal", { theirs, ...(fill ? { want: "FILL", on: ["place"], needed: () => isNoRow(n.parent) } : {}) })]),
    ...(top && bottom ? [] : [copySize(walk, n, "layoutSizingVertical", { theirs })]),
    ...(theirs ? [] : typed).map((t): Setting => ({ field: t.field, called: t.name, want: sets[t.name], now: () => t.is, set: () => {} })),
    ...Object.entries(sets).map(([name, words]): Setting => ({
      field: field(name),
      called: name,
      want: words,
      // When their property was deleted, what someone typed went with it: another has another number.
      theirs,
      // One that has none to read yet has its part's own when Figma found nothing else for it.
      ...(propertiesOf(n)[id(name)] ? {} : { late: (is: Held) => is !== set?.componentPropertyDefinitions[id(name)]?.defaultValue }),
      // A copy whose look or property was deleted has none to read. That is said there, and the words come back with it.
      // A new one is given its words even where its part starts with the same: it keeps them when that changes.
      now: () => {
        const is = propertiesOf(n)[id(name)]?.value as string | undefined;
        const anew = [n.id, id(name)].some((it) => walk.made.has(it));
        if (follows(name, is)) return anew && kept(name) !== undefined ? null : words;
        return anew ? null : is ?? words;
      },
      set: () => {
        const own = kept(name);
        if (own !== undefined) leave(walk, n, field(name));
        n.setProperties({ [id(name)]: own ?? words });
      },
    })),
  ];
}
