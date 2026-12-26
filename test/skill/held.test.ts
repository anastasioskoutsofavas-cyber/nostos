// When two values are the same to the eye. Too strict, and what the plugin or a browser rounded reads as a person's
// change; too loose, and a small change of theirs goes unseen.
import { expect, test } from "vitest";
import { same } from "../../skills/figma-design-system/scripts/held.mjs";
import { colourIn } from "../../skills/figma-design-system/scripts/write-token.mjs";

const grey = (n: number) => ({ r: n / 255, g: n / 255, b: n / 255, a: 1 });

test("one step of any colour is a change, and what a picker keeps between two steps is not", () => {
  for (let n = 0; n < 255; n++) {
    expect(same(grey(n), grey(n + 1)), `${n}`).toBe(false);
    expect(same(grey(n), grey(n + 0.5)), `${n} and a half`).toBe(true);
  }
  expect(same({ ...grey(0), a: 0.5 }, { ...grey(0), a: 0.504 })).toBe(false);
});

test("what a browser is off by as it works out a deep colour is no change", () => {
  // #01ee01, as a browser reads the oklch() that comes to it.
  expect(same(colourIn("#01ee01")!, { r: 0.429 / 255, g: 238.01 / 255, b: 1.026 / 255, a: 1 })).toBe(true);
  expect(same(colourIn("#01ee01")!, colourIn("#00ee01")!)).toBe(false);
});
