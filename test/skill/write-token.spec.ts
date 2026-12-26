// The colours written into someone's stylesheet, read back by a browser: it says what each comes to, not the sums here.
import { expect, test } from "@playwright/test";
import { same } from "../../skills/figma-design-system/scripts/held.mjs";
import { colourIn, inNotation } from "../../skills/figma-design-system/scripts/write-token.mjs";

const NOTATIONS = ["#fff", "rgb(1, 2, 3)", "rgb(1 2 3 / 0.5)", "rgb(1% 2% 3%)", "hsl(1, 2%, 3%)", "hsl(1deg 2% 3% / 40%)", "oklch(70.4% .191 22.216)", "oklch(0.7 0.19 22)", "oklch(45% 50% 264deg / 0.5)"];

test("a browser reads each as the colour that was meant, in every notation", async ({ page }) => {
  // Every corner of the cube and points inside it, always the same ones. A hair outside it is brought to its edge, as on a screen.
  const steps = [0, 1, 17, 51, 102, 128, 187, 238, 254, 255];
  const colours = steps.flatMap((r, i) => steps.flatMap((g, j) => steps.filter((_, k) => (i + j + k) % 3 === 0).map((b) => [r, g, b])));
  const asked = NOTATIONS.flatMap((code) => colours.map(([r, g, b]) => ({ meant: [r, g, b], text: inNotation(code, null, { r: r / 255, g: g / 255, b: b / 255, a: 1 })! })));
  const read = await page.evaluate((texts) => {
    const probe = document.body.appendChild(document.createElement("i"));
    return texts.map((text) => {
      probe.style.color = "";
      probe.style.color = `color(from ${text} srgb r g b)`;
      return (getComputedStyle(probe).color.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).slice(0, 3).map((n) => Math.min(1, Math.max(0, Number(n))) * 255);
    });
  }, asked.map((a) => a.text));
  const colour = ([r, g, b]: number[]) => ({ r: r / 255, g: g / 255, b: b / 255, a: 1 });
  const off = asked.filter(({ meant }, i) => !same(colour(meant), colour(read[i])));
  expect(off.slice(0, 5)).toEqual([]);
  // And so does the script, for it finds a line by what its colour comes to.
  const other = asked.filter(({ text }, i) => !same({ ...colourIn(text)!, a: 1 }, colour(read[i])));
  expect(other.slice(0, 5)).toEqual([]);
});
