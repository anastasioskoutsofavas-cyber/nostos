// Draws both ways: leaving what someone changed, then putting the code's values back over it.
import { expect } from "vitest";
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { check } from "../src/check.ts";
import { draw, plan } from "../src/draw.ts";
import type { Change } from "../src/settle.ts";

/**
 * Draws a kit and gives back what the plan said, which is what a person says yes to. It is what is done, all of it, and
 * Check finds something wrong whenever there is something to say, but for a layer that is hidden because the code no
 * longer has it. What is theirs stays, and is all there is to say from then on; once they ask for the code's, nothing is.
 * `again` has the plugin start anew, as in Figma.
 */
export async function drawBoth(k: Kit, again: () => void): Promise<Change[]> {
  const planned = async () => (again(), await plan(k));
  const said = await planned();
  again();
  const wrong = (await check(k)).unexplained;
  if (said.some((c) => !c.says.endsWith("It stays hidden until you delete it"))) expect(wrong).not.toEqual([]);
  again();
  expect(await draw(k)).toEqual(said);
  const left = async () => (await planned()).filter((c) => c.what !== "gone").map((c) => `${c.what}: ${c.says}`);
  const theirs = said.filter((c) => c.what === "yours").map((c) => `${c.what}: ${c.says}`);
  expect(await left()).toEqual(theirs);
  if (!theirs.length) return said;
  again();
  await draw(k, { back: true });
  expect(await left()).toEqual([]);
  return said;
}
