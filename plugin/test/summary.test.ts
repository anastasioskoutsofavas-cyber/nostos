// The plan as a person reads it: what is the same in several looks of a part is said once, with which looks those are.
import { expect, test } from "vitest";
import { lookName, type Look } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { inStates, smallKit } from "../../test/skill/small-kit.ts";
import { summary } from "../src/summary.ts";

const kit = inStates(smallKit(), ["Rest", "Hover", "Focus", "Pressed"]);
const looks = kit.components[0].variants.map((v) => v.look);
const inLooks = (some: Look[], words: string, what: "make" | "change" | "yours" = "change") => some.map((look) => ({ key: `label/${lookName(look)}/words`, what, says: `Label, ${lookName(look)}, ${words}` }));
const lines = (changes: Parameters<typeof summary>[0]) => summary(changes, kit).map(({ what, says }) => `${what}: ${says}`);

test("in all of a part's looks, in those alike, in any others, and in one", () => {
  expect(lines(inLooks(looks, "words: size goes from 14 to 16"))).toEqual(["change: Label, words: size goes from 14 to 16"]);
  expect(lines(inLooks(looks.filter((l) => l.State === "Hover"), "words: size goes from 14 to 16"))).toEqual(["change: Label, State=Hover, words: size goes from 14 to 16"]);
  expect(lines(inLooks([looks[0], looks[1], looks[2], looks[7]], "words: size goes from 14 to 16"))).toEqual(["change: Label, 4 of its 8 looks, words: size goes from 14 to 16"]);
  expect(lines(inLooks([looks[1], looks[6]], "words: size goes from 14 to 16"))).toEqual(["change: Label, Theme=Light, State=Hover and Theme=Dark, State=Focus, words: size goes from 14 to 16"]);
  expect(lines(inLooks([looks[5]], "words: size goes from 14 to 16"))).toEqual(["change: Label, Theme=Dark, State=Hover, words: size goes from 14 to 16"]);
});

test("what differs stays apart, in the order it came, and what is of no look is as it is", () => {
  const page = { key: "page", what: "change" as const, says: "The page: what the last Draw left is put in its place" };
  const brand = { key: "Colour light/color/brand", what: "change" as const, says: "color/brand in Colour light goes from #ffffff to #000000" };
  expect(lines([brand, ...inLooks(looks.slice(0, 2), "words: size goes from 14 to 16"), page, page, ...inLooks(looks.slice(0, 2), "words: size goes from 14 to 16", "yours"), ...inLooks(looks.slice(0, 2), "words: size goes from 14 to 18")])).toEqual([
    "change: color/brand in Colour light goes from #ffffff to #000000",
    "change: Label, Theme=Light, State=Rest or Hover, words: size goes from 14 to 16",
    "change: The page: what the last Draw left is put in its place",
    "change: The page: what the last Draw left is put in its place",
    "yours: Label, Theme=Light, State=Rest or Hover, words: size goes from 14 to 16",
    "change: Label, Theme=Light, State=Rest or Hover, words: size goes from 14 to 18",
  ]);
});

test("new variables are counted", () => {
  const made = (key: string, says: string) => ({ key, what: "make" as const, says });
  expect(lines([made("Colour light/color/brand", "color/brand in Colour light"), made("Size and type/space/2", "space/2 in Size and type"), made("label", "Label")])).toEqual(["make: 2 variables", "make: Label"]);
});

test("the file's stamp names the new version, and no day that isn't there yet", () => {
  const stamp = (from: string, to: string) => ({ key: "stamp", what: "change" as const, says: `The stamp: version, commit and date: words go from ${from} to ${to}` });
  expect(lines([stamp("fern 0.3.0, commit 1234567890, drawn 24 December 2026", "fern 0.4.0, commit abcdef1234, drawn ")])).toEqual([
    "change: The stamp: version, commit and date: words go from fern 0.3.0, commit 1234567890, drawn 24 December 2026 to fern 0.4.0, commit abcdef1234, and today's date",
  ]);
});

test("looks that all get the same into their names are one line", () => {
  const called = (from: string, to: string) => ({ key: `label/${to}`, what: "change" as const, says: `Label, ${from} is called ${to} now` });
  const names = looks.map(lookName);
  expect(lines(names.map((n) => called(n.replace(/, State=.*$/, ""), n)).filter((_, i) => i % 4 === 0))).toEqual(["change: Label: 2 looks have State=Rest in their names now"]);
  expect(lines(names.slice(0, 2).map((n) => called(`${n}, Size=Big`, n)))).toEqual(["change: Label: 2 looks no longer have Size=Big in their names"]);
  expect(lines([called("Theme=Light, State=Default", "Theme=Light, State=Rest"), called("Theme=Dark, State=Default", "Theme=Dark, State=Rest")])).toEqual(["change: Label: 2 looks have State=Rest in their names now, and no longer State=Default"]);
  expect(lines([called("Theme=Light, State=Default", "Theme=Light, State=Rest")])).toEqual(["change: Label, Theme=Light, State=Default is called Theme=Light, State=Rest now"]);
});
