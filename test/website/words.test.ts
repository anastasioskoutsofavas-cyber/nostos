// The website promises what the tools do, and no more.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { expect, test } from "vitest";
import { fileOfFont, FONTS } from "../../website/live/fonts.ts";

const website = new URL("../../website/", import.meta.url);

/** Each was once written, and each says more than is so. */
const TOO_MUCH = [
  /every colou?r and size is tied/i, /take every change home/i, /every part in every state/i, /one file holds every colou?r, size and letter/i, /nothing leaves your computer/i,
  /never undoes/i, /nothing (someone|you) drew is lost/i, /takes everything|everything Base UI’s/i, /the only one/i, /every change (you|someone) make/i, /pixel.perfect/i, /exactly the same/i,
];
test("no page says more than is so", () => {
  const files = ["README.md", ...["pages", "live", "examples"].flatMap((folder) => readdirSync(new URL(folder, website)).map((file) => `${folder}/${file}`))];
  for (const file of files) for (const words of TOO_MUCH) expect(readFileSync(new URL(file, website), "utf8"), file).not.toMatch(words);
});

test("every font to choose is served by the website itself, with its licence", () => {
  expect(Object.keys(FONTS).length).toBeGreaterThan(40);
  const files = new Set(readdirSync(new URL("fonts", website)));
  for (const name of Object.keys(FONTS)) {
    const file = fileOfFont(name), licence = ["OFL", "LICENSE"].map((l) => file.replace(".woff2", `-${l}.txt`)).find((f) => files.has(f));
    expect([files.has(file), licence !== undefined], name).toEqual([true, true]);
    expect(readFileSync(new URL(`fonts/${licence}`, website), "utf8"), name).toMatch(/SIL OPEN FONT LICENSE|Apache License/i);
    expect(statSync(new URL(`fonts/${file}`, website)).size, name).toBeLessThan(120_000);
  }
});
test("the first look's letters are the starter's own, which the website doesn't bring twice", () => {
  expect(existsSync(new URL("fonts/inter.woff2", website))).toBe(false);
});
