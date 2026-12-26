// The plan as a person reads it: in few words, however many looks a part has.
import { looksSaid } from "../../skills/figma-design-system/scripts/facts.mjs";
import { lookName, type Kit, type Look } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import type { Change } from "./settle.ts";

type Line = Pick<Change, "what" | "says">;
/** What several looks of a part have alike: which those are, and what is said of them after their names. */
interface Alike extends Line {
  part: string;
  its: Look[];
  all: Look[];
  words: string;
}

/** How many variables are made, then the other changes in their order: what is the same in several looks of a part is one line. */
export function summary(changes: readonly Change[], kit: Kit): Line[] {
  const isVariable = (c: Change) => c.what === "make" && / in (Colour light|Colour dark|Size and type)$/.test(c.says);
  const made = changes.filter(isVariable).length;
  const parts = kit.components.map(({ key, name, variants }) => ({ key, name, all: variants.map((v) => v.look) }));
  const lines = new Map<string, Alike>();
  for (const [i, change] of changes.entries()) {
    if (isVariable(change)) continue;
    const { key, what } = change;
    // The day is written when it is drawn.
    const says = change.says.replace(/, drawn $/, ", and today's date");
    const part = parts.find((p) => key.startsWith(`${p.key}/`));
    const its = part?.all.filter((look) => [key, `${key}/`].some((k) => k === `${part.key}/${lookName(look)}` || k.startsWith(`${part.key}/${lookName(look)}/`))) ?? [];
    const [words, alike] = part && its.length ? afterName(says, part.name, its[0]) : [says, null];
    const id = alike === null ? `${i}` : `${what} ${part!.key} ${alike}`;
    const line = lines.get(id);
    if (line) line.its.push(...its);
    else lines.set(id, { what, says, part: part?.name ?? "", its, all: part?.all ?? [], words });
  }
  return [...(made ? [{ what: "make" as const, says: `${made} variables` }] : []), ...[...lines.values()].map(together)];
}

/** What is said of a look after its name, and what of that others can have alike: none where it is said in another way. */
function afterName(says: string, part: string, look: Look): [string, string | null] {
  const names = /^(.*) is called (.*) now$/s.exec(says);
  if (names && names[1].startsWith(`${part}, `)) {
    const [from, to] = [names[1].slice(part.length + 2), names[2]].map((n) => n.split(", "));
    const [more, less] = [to.filter((p) => !from.includes(p)), from.filter((p) => !to.includes(p))].map((l) => l.join(", "));
    const words = `: # looks ${more ? `have ${more} in their names now${less && `, and no longer ${less}`}` : `no longer have ${less} in their names`}`;
    return [words, words];
  }
  const name = `${part}, ${lookName(look)}`;
  return says.startsWith(name) ? [says.slice(name.length), says.slice(name.length)] : [says, null];
}

/** One line for all that have it alike. */
function together({ what, says, part, its, all, words }: Alike): Line {
  if (its.length < 2) return { what, says };
  if (words.startsWith(": # looks ")) return { what, says: part + words.replace("#", `${its.length}`) };
  const which = looksSaid(its, all);
  // Where no property tells them from the others, more than three are too many names to read.
  const some = / more looks?$/.test(which) ? `${its.length} of its ${all.length} looks` : which;
  return { what, says: `${part}${some && `, ${some}`}${words}` };
}
