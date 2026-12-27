// The way home from Figma, for each of the starter's tokens: its kit has what a build made of a value, and the stylesheet what a person wrote.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Kit, Variable } from "../skills/figma-design-system/scripts/kit-format.mjs";
import { planTokens } from "../skills/figma-design-system/scripts/write-token.mjs";

const read = (file: string) => readFileSync(new URL(`../starter/${file}`, import.meta.url), "utf8");
const kit = JSON.parse(read("figma/kit/kit.json")) as Kit;
const css = read("src/tokens.css");

/** Another value of the same kind. A font's is a list, which a person writes. */
const other = ({ value }: Variable) => (typeof value === "number" ? value + 4 : typeof value === "object" && "r" in value ? { r: 0.2, g: 0.4, b: 0.6, a: value.a } : undefined);

test("a new number or colour is written in the one line that has it, whichever token it is", () => {
  const changed = kit.variables.flatMap((v) => other(v) ?? []).length;
  expect(kit.variables.filter((v) => other(v) === undefined).map((v) => v.css)).toEqual(["--font"]);
  const plans = kit.variables.flatMap((v) => {
    const now = other(v);
    return now === undefined ? [] : [planTokens([{ key: v.key, now }], kit, new Map([["src/tokens.css", css]]))];
  });
  expect(plans.flatMap((p) => p.left.map(({ why }) => why))).toEqual([]);
  expect(plans.flatMap((p) => p.writes)).toHaveLength(changed);
});
