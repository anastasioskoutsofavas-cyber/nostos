// Someone works in the file and the code changes, both at once and at random. What someone made stays, is said before the
// Draw as after it, and is all there is to say from then on. Once they ask for the code's values there is nothing.
import { expect, test, vi } from "vitest";
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { draw, plan } from "../src/draw.ts";
import { keyOf } from "../src/keys.ts";
import type { Change } from "../src/settle.ts";
import { standIn } from "./figma.ts";
import { byHand, HANDS, type Done } from "./hands.ts";
import { kits } from "./random-kits.ts";

vi.setConfig({ testTimeout: 120_000 }); // only for what hangs: a slow computer needs its time

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const FONTS = [["Inter", "Regular"], ["Inter", "Bold"], ["JetBrains Mono", "Regular"], ["JetBrains Mono", "Bold"]].map(([family, style]) => ({ family, style }));
const inCopy = (n: Any): boolean => n !== null && (n.type === "INSTANCE" || inCopy(n.parent));
/** A line of a plan without the values: those are told as things are by then. */
const line = (c: Change) => `${c.what}: ${c.says.replace(/ (was|were) changed by hand.*$/s, " by hand")}`;

/** Whether a plan says that something someone made goes: put back, no longer in the code, or of another kind there. */
function isSaid(plan: Change[], done: Done) {
  // A look can have another name in the code by then.
  const key = inAnyLook(done.key);
  const last = key.split("/").at(-1);
  return plan.some((c) => {
    const its = inAnyLook(c.key);
    return (c.what === "by hand" && (key === its || key.startsWith(`${its}/`) || its.endsWith(`/${last}`))) || ((c.what === "gone" || / is now | is no longer in the code/.test(c.says)) && done.key.startsWith(c.key));
  });
}
const inAnyLook = (key: string) => key.replace(/\/[^/=]+=[^/]+/, "/a look");

/** Draws a kit, has someone change `times` things, and draws the next: what went wrong with what they made. */
async function wrong(seed: number, much: number, times: number, only?: string) {
  const file = standIn({ fonts: FONTS.map((f) => `${f.family} ${f.style}`) });
  (globalThis as Any).figma = file.figma;
  const planned = async (k: Kit) => (file.again(), (await plan(k)).filter((c) => c.what !== "gone").map(line));
  const next = kits(seed, much);
  await draw(next());
  for (const f of FONTS) await figma.loadFontAsync(f);
  const things = (figma.root.children[0] as Any).findAll((n: Any) => keyOf(n) && keyOf(n) !== "stamp" && !inCopy(n.parent));
  const done = byHand(seed, times, { things, tokens: await figma.variables.getLocalVariablesAsync(), styles: await figma.getLocalTextStylesAsync(), groups: await figma.variables.getLocalVariableCollectionsAsync() }, only);
  const theirs = done.map((d) => d.reads());
  const about = `number ${seed}: ${done.map((d) => `${d.did} of ${d.key}`).join(", ")}`;
  const kit = next();
  file.again();
  const said = await plan(kit);
  file.again();
  await draw(kit);
  const found = done.filter((d, i) => d.reads() !== theirs[i] && !isSaid(said, d)).map((d) => `${about}: ${d.did} of ${d.key} is lost`);
  const [before, after] = [said.filter((c) => c.what === "yours").map(line), await planned(kit)];
  if (after.join() !== before.join()) found.push(`${about}: then it says ${after.filter((s) => !before.includes(s))}, and no longer ${before.filter((s) => !after.includes(s))}`);
  file.again();
  await draw(kit, { back: true });
  return [...found, ...(await planned(kit)).map((s) => `${about}: put back, it still says ${s}`)];
}

test.each([0, 1, 2, 3])("what someone made of a file stays as the code changes round it (%s of 4)", async (part) => {
  const found: string[] = [];
  for (let seed = part; seed < 32; seed += 4) found.push(...await wrong(seed, 0.4, 5));
  expect(found).toEqual([]);
});

test.each(Object.keys(HANDS))("one change by hand stays when all the code changes: %s", async (only) => {
  const found: string[] = [];
  for (const seed of [1, 2]) found.push(...await wrong(seed, 1, 2, only));
  expect(found).toEqual([]);
});
