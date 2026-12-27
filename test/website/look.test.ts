// The look a visitor makes on the website: what it changes in the starter's tokens, and what it doesn't believe.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { changes, contrast, controlOf, fileText, first, heights, shuffled, sound, themes, valueOf, worn, type Look } from "../../website/live/look.ts";

const paper = readFileSync(new URL("../../starter/src/tokens.css", import.meta.url), "utf8");
const names = (look: Partial<Look>) => { const c = changes({ ...first, ...look }); return [c.light.map((x) => x.name).sort(), c.dark.map((x) => x.name).sort()]; };

test("untouched, it is the starter's own file, and adds nothing to the page", () => {
  expect(fileText(first)).toBe(paper);
  expect(worn(first)).toBe("");
});

test("each thing a visitor changes is so many lines of the file", () => {
  expect(names({ colour: "aegean" })).toEqual([["accent", "accent-soft"], ["accent", "accent-soft"]]);
  expect(names({ corners: 2 })).toEqual([["radius-1", "radius-2", "radius-3"], []]);
  expect(names({ quick: 300, ease: "spring" })).toEqual([["ease", "time-quick"], []]);
  expect(names({ type: "Figtree" })).toEqual([["font"], []]);
  expect(names({ unit: 5 })[0]).toEqual(["control", "control-small", "space-1", "space-2", "space-3", "space-4", "space-6"]);
  expect(names({ night: { paper: "#101418" } })).toEqual([[], ["paper", "paper-raised", "paper-soft"]]);
});

test("every token can be changed", () => {
  const all: Look = {
    ...first, colour: "#ff5500", corners: 3, type: "serif", text: 16, title: 24, lines: 1.6, body: 450, strong: 650, unit: 5, control: 10, mark: 20, faded: 0.6, quick: 60, steady: 60, slow: 60, ease: "even",
    light: { paper: "#fffdf5", ink: "#101010", "ink-soft": "#505050", line: "#dddddd", "line-strong": "#777777", danger: "#aa0000", focus: "#0055ff", shade: "rgb(0 0 0 / 0.3)", veil: "rgb(0 0 0 / 0.6)" },
  };
  const was = [...themes("paper").light.keys()], now = changes(all).light.map((c) => c.name);
  expect(was.filter((name) => !now.includes(name))).toEqual([]);
});

test("the file it gives has every change in it, and is otherwise the same", () => {
  const look = { ...first, base: "soft" as const, colour: "clay", corners: 12 }, text = fileText(look), c = changes(look);
  for (const { name, now } of c.light) expect(text.split('[data-theme="dark"]')[0]).toContain(`--${name}: ${now};`);
  for (const { name, now } of c.dark) expect(text.split('[data-theme="dark"]')[1]).toContain(`--${name}: ${now};`);
  expect(text.split("\n")).toHaveLength(readFileSync(new URL("../../starter/looks/soft.css", import.meta.url), "utf8").split("\n").length);
});

test("a colour of the visitor's own can be read in the dark, and so can the words on it", () => {
  for (const colour of ["#000000", "#001a66", "#7f7f7f", "#ffd400", "#ffffff"]) {
    for (const dark of [false, true]) {
      const look = { ...first, colour, dark }, accent = valueOf(look, "accent");
      expect(contrast(accent, valueOf(look, "on-accent"))).toBeGreaterThanOrEqual(4.5);
      if (dark) expect(contrast(accent, valueOf(look, "paper"))).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("the height of what is pressed can be set to each step of its slider", () => {
  for (const unit of [3, 4, 5, 6]) {
    const [from, to, step] = heights({ ...first, unit });
    for (let v = from; v <= to; v += step) expect(controlOf({ ...first, unit, control: v / unit }), `a grid of ${unit}`).toBe(v);
  }
});

test("a look by chance can always be read", () => {
  for (let i = 0; i < 400; i++) for (const dark of [false, true]) {
    const look = shuffled(dark), read = (a: string, b: string) => contrast(valueOf(look, a), valueOf(look, b));
    expect(Math.min(read("ink", "paper"), read("ink", "paper-soft"), read("ink-soft", "paper"), read("ink-soft", "paper-soft"), read("on-accent", "accent"), read("on-accent", "accent-soft")), JSON.stringify(look)).toBeGreaterThanOrEqual(4.5);
    expect(read("line-strong", "paper"), JSON.stringify(look)).toBeGreaterThanOrEqual(3);
  }
});

test("what another version or another hand left in the browser is not believed", () => {
  for (const kept of [null, 7, "paper", [], { base: "toString" }, { colour: "red; } body { display: none" }, { type: "constructor" }, { corners: "9; }" }, { text: 400 }, { unit: 0 }, { quick: -1 }, { ease: "own" }, { light: { paper: "url(x)" } }, { night: 3 }, { light: { nothing: "#ffffff" } }])
    expect(sound(kept), JSON.stringify(kept)).toEqual(first);
  const good = { ...first, colour: "#123456", corners: 5, type: "Lora", dark: true, light: { shade: "rgb(28 28 26 / 0.4)" } };
  expect(sound(JSON.parse(JSON.stringify(good)))).toEqual(good);
  for (let i = 0; i < 50; i++) { const look = shuffled(false); expect(sound(JSON.parse(JSON.stringify(look)))).toEqual(look); }
});
