// "How to use it" shows one colour on its way home: in the words the tools say it in.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { draw } from "../../plugin/src/draw.ts";
import { keyOf } from "../../plugin/src/keys.ts";
import { linesOf, yoursOf } from "../../plugin/src/yours.ts";
import { standIn } from "../../plugin/test/figma.ts";
import { read } from "../../website/parts.ts";

test("the plugin says the change as the website does", { timeout: 120_000 }, async () => {
  const kit = JSON.parse(readFileSync(new URL("../../starter/figma/kit/kit.json", import.meta.url), "utf8")), { now, plugin } = read().change;
  const file = standIn({ fonts: ["Inter Regular", "Inter/Semi Bold", "Inter Medium"] });
  Object.assign(globalThis, { figma: file.figma });
  await draw(kit);
  const accent = (await figma.variables.getLocalVariablesAsync()).find((v) => keyOf(v) === "Colour light/accent")!, [r, g, b] = [1, 3, 5].map((i) => parseInt(now.slice(i, i + 2), 16) / 255);
  accent.setValueForMode(Object.keys(accent.valuesByMode)[0], { r, g, b, a: 1 });
  file.again();
  expect(linesOf(await yoursOf(kit), kit)).toEqual([plugin]);
});
