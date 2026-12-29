// A token's new value, written where the code gives it: the one line that does, in the notation that line is in.
// Anything less certain is left for a person, with the places it could be.
import { describe, expect, test } from "vitest";
import type { Kit, Variable } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import type { Held } from "../../skills/figma-design-system/scripts/held.mjs";
import { colourIn, declarationsIn, inNotation, planTokens, written } from "../../skills/figma-design-system/scripts/write-token.mjs";

const hex = (v: string) => colourIn(v)!;

describe("the declarations in a stylesheet", () => {
  const named = (css: string, how?: { lines?: boolean }) => declarationsIn(css, how).map(({ name, value, line }) => [name, value, line]);

  test("each has its name, its value and its line, whatever it is nested in", () => {
    expect(named(":root {\n  --a: #fff;\n  --b : 1rem ;\n}\n@media (min-width: 40em) {\n  :root { --a:var(--b,\n 2px) }\n}\n@theme { --c: 4px !important; }")).toEqual([
      ["--a", "#fff", 2], ["--b", "1rem", 3], ["--a", "var(--b,\n 2px)", 6], ["--c", "4px", 9],
    ]);
  });

  test("one in a comment, in words or in an address is none", () => {
    expect(named('/* --a: 1px; */ .x { content: "; --b: 2px;"; background: url(data:x;--c:3px;y); --d: 4px; /* } */ --e: "a;b}" }')).toEqual([["--d", "4px", 1], ["--e", '"a;b}"', 1]]);
    // Two slashes start a comment in Sass and Less, and nothing in CSS.
    const css = ":root {\n// it's --a: 1px;\n--b: url(http://x.y/z);\n}";
    expect(named(css, { lines: true })).toEqual([["--b", "url(http://x.y/z)", 3]]);
    expect(named(":root { --b: a//b; --c: 1px }")).toEqual([["--b", "a//b", 1], ["--c", "1px", 1]]);
  });

  test("where its value stands is where it is put", () => {
    const css = ":root { --a: /* old */ 1px /* why */; --b\\.5:2px }";
    const [a, b] = declarationsIn(css);
    expect(css.slice(...a.at)).toBe("1px");
    expect([b.name, css.slice(...b.at)]).toEqual(["--b.5", "2px"]);
  });
});

describe("a value in the notation of the one it takes the place of", () => {
  test.each<[string, string, string]>([
    ["#0f766e", "#0d9488", "#0d9488"],
    ["#0F766E", "#0d9488", "#0D9488"],
    ["#fff", "#eeeeee", "#eee"],
    ["#fff", "#eeeeef", "#eeeeef"],
    ["#0f766e", "#0d948880", "#0d948880"],
    ["white", "#0d9488", "#0d9488"],
    ["rgb(15, 118, 110)", "#0d9488", "rgb(13, 148, 136)"],
    ["rgb(15 118 110 / 0.25)", "#0d948880", "rgb(13 148 136 / 0.502)"],
    ["rgba(15,118,110,.25)", "#0d9488", "rgba(13,148,136,1)"],
    ["rgb(15 118 110 / 25%)", "#0d948880", "rgb(13 148 136 / 50.2%)"],
    ["rgb(15 118 110)", "#0d948880", "rgb(13 148 136 / 0.502)"],
    ["hsl(175, 77%, 26%)", "#0d9488", "hsl(174.67, 83.85%, 31.57%)"],
    ["222.2 47.4% 11.2%", "#0d9488", "174.67 83.85% 31.57%"],
    ["222.2 47.4% 11.2% / 0.5", "#0d948880", "174.67 83.85% 31.57% / 0.502"],
  ])("%s to %s", (code, now, to) => expect(inNotation(code, colourIn(code) ?? null, hex(now))).toBe(to));

  test.each(["oklch(70.4% .191 22.216)", "oklch(0.704 0.191 22.216)", "oklch(45% 50% 264deg)", "oklch(70% .1 20 / 50%)", "hsl(20 10% 50% / 0.5)"])("%s comes to the same colour, and stays %s", (code) => {
    for (const now of ["#0d9488", "#ffffff", "#000000", "#7f7f7f", "#ff5500", "#123456"]) {
      const to = inNotation(code, null, hex(now))!;
      expect(to.replace(/[\d.]+/g, "n").replace(/n deg/, "ndeg")).toBe(code.replace(/[\d.]+/g, "n"));
      const [is, want] = [colourIn(to)!, hex(now)];
      for (const c of ["r", "g", "b"] as const) expect(Math.abs(is[c] - want[c]), `${now} as ${to}`).toBeLessThan(1 / 600);
    }
  });

  test.each<[string, Held, Held, string]>([
    ["0.5rem", 8, 10, "0.625rem"],
    [".25rem", 4, 6, ".375rem"],
    ["4px", 4, 5, "5px"],
    ["4px", 4, 4.5, "4.5px"],
    ["1rem", 16, 8, "0.5rem"],
    // As Figma counts opacity, in hundredths.
    ["0.8", 80, 85, "0.85"],
    ["200ms", 200, 150, "150ms"],
    [".2s", 200, 150, ".15s"],
    ["-1px", -1, -2, "-2px"],
    ["1rem", 16, 100 / 3, "2.0833rem"],
  ])("%s, which is %s, to %s", (code, was, now, to) => expect(inNotation(code, was, now)).toBe(to));

  // The code may put its own opacity after it, as in hsl(var(--brand) / 0.9), and then one of its own breaks the colour.
  test("a bare triple that had no opacity gets none", () => expect(inNotation("222.2 47.4% 11.2%", null, hex("#0d948880"))).toBeUndefined());

  test("what has no such notation is nobody's guess", () => {
    for (const [code, was, now] of [["calc(1rem + 2px)", 18, 20], ["0", 0, 4], ["50%", 9999, 8], ['"Inter", sans-serif', "Inter", "Roboto"], ["clamp(1rem, 2vw, 3rem)", 16, 20], ["color-mix(in srgb, red 50%, blue)", null, hex("#0d9488")], ["1rem", 16, hex("#0d9488")], ["#fff", hex("#fff"), 4]] as [string, Held, Held][]) {
      expect(inNotation(code, was, now), code).toBeUndefined();
    }
  });
});

/** Tokens as a kit has them. One colour has the same line in both themes unless `dark` says another. */
const token = (key: string, value: Variable["value"], code: string): Variable => {
  const css = `--${key.split("/")[1].replace(/@\d+$/, "")}`;
  return { key, collection: key.split("/")[0] as Variable["collection"], name: css.slice(2), type: typeof value === "number" ? "FLOAT" : "COLOR", value, css, code, from: css, about: "", scopes: [] };
};
const CSS = ":root {\n  --teal: #0f766e;\n  --mint: #5eead4;\n  --brand: var(--teal);\n  --gap: 0.5rem;\n  --wide: 1rem;\n  --near: var(--gap);\n}\n.dark {\n  --brand: var(--mint);\n}\n";
const KIT = {
  variables: [
    token("Colour light/teal", hex("#0f766e"), "#0f766e"), token("Colour dark/teal", hex("#0f766e"), "#0f766e"),
    token("Colour light/mint", hex("#5eead4"), "#5eead4"), token("Colour dark/mint", hex("#5eead4"), "#5eead4"),
    token("Colour light/brand", { link: "Colour light/teal" }, "var(--teal)"), token("Colour dark/brand", { link: "Colour dark/mint" }, "var(--mint)"),
    token("Size and type/gap", 8, ".5rem"), token("Size and type/wide", 16, "1rem"), token("Size and type/near", { link: "Size and type/gap" }, "var(--gap)"),
  ],
} as Kit;

describe("which line a token's new value goes in", () => {
  const plan = (changes: [string, Held][], files: Record<string, string> = { "src/tokens.css": CSS }, kit = KIT) => {
    const { writes, left } = planTokens(changes.map(([key, now]) => ({ key, now })), kit, new Map(Object.entries(files)));
    return { writes: writes.map(({ file, line, from, to, keys }) => `${file}:${line} ${from} > ${to} (${keys.join(" and ")})`), left: left.map(({ keys, why }) => `${keys.join(" and ")}: ${why}`) };
  };

  test("the one that has the value it had, as the code writes it or a build shortened it", () => {
    expect(plan([["Size and type/gap", 10]])).toEqual({ writes: ["src/tokens.css:5 0.5rem > 0.625rem (Size and type/gap)"], left: [] });
  });

  test("a time, or a colour with an opacity, that a build shortened", () => {
    const css = ":root {\n  --quick: 120ms;\n  --slow: 0.3s;\n  --shade: rgb(28 28 26 / 0.14);\n  --veil: rgb(0 0 0 / 0.5);\n}\n";
    const kit = { variables: [
      token("Size and type/quick", 120, ".12s"), token("Size and type/slow", 300, "300ms"),
      token("Colour light/shade", hex("#1c1c1a24"), "#1c1c1a24"), token("Colour light/veil", hex("#00000080"), "#00000080"),
    ] } as Kit;
    expect(plan([["Size and type/quick", 180], ["Size and type/slow", 450], ["Colour light/shade", hex("#1c1c1a33")], ["Colour light/veil", hex("#00000099")]], { "a.css": css }, kit)).toEqual({ writes: [
      "a.css:2 120ms > 180ms (Size and type/quick)", "a.css:3 0.3s > 0.45s (Size and type/slow)",
      "a.css:4 rgb(28 28 26 / 0.14) > rgb(28 28 26 / 0.2) (Colour light/shade)", "a.css:5 rgb(0 0 0 / 0.5) > rgb(0 0 0 / 0.6) (Colour light/veil)",
    ], left: [] });
    // Another time, or an opacity a step away, isn't the one the token has.
    const other = { "a.css": css.replace("120ms", "121ms").replace("0.14", "0.145") };
    expect(plan([["Size and type/quick", 180], ["Colour light/shade", hex("#1c1c1a33")]], other, kit).left).toEqual([
      "Size and type/quick: a.css:2 has --quick, but as 121ms and not .12s.", "Colour light/shade: a.css:4 has --shade, but as rgb(28 28 26 / 0.145) and not #1c1c1a24.",
    ]);
  });

  test("a token of one theme, tied to another or given a colour of its own", () => {
    expect(plan([["Colour light/brand", { tie: "Colour light/mint" }]]).writes).toEqual(["src/tokens.css:4 var(--teal) > var(--mint) (Colour light/brand)"]);
    // In the notation of the colour it was tied to.
    expect(plan([["Colour dark/brand", hex("#0d9488")]]).writes).toEqual(["src/tokens.css:10 var(--mint) > #0d9488 (Colour dark/brand)"]);
    expect(plan([["Size and type/near", 12]]).writes).toEqual(["src/tokens.css:7 var(--gap) > 0.75rem (Size and type/near)"]);
  });

  test("a line both themes have is written when both were changed alike, and otherwise left", () => {
    expect(plan([["Colour light/teal", hex("#0d9488")], ["Colour dark/teal", hex("#0d9488")]])).toEqual({ writes: ["src/tokens.css:2 #0f766e > #0d9488 (Colour light/teal and Colour dark/teal)"], left: [] });
    const alone = plan([["Colour light/teal", hex("#0d9488")]]);
    expect(alone.writes).toEqual([]);
    expect(alone.left).toEqual(["Colour light/teal: src/tokens.css:2 gives --teal its value in both themes, and only the light one was changed. Ask whether the dark one should follow, or keep its own."]);
    expect(plan([["Colour light/teal", hex("#0d9488")], ["Colour dark/teal", hex("#ff0000")]]).left).toEqual(["Colour light/teal and Colour dark/teal: src/tokens.css:2 gives --teal its value in both themes, and they were changed to different ones. Give the dark theme a value of its own."]);
  });

  test("a colour that has both themes in one light-dark() is written at its own place in it", () => {
    const css = ":root {\n  --page: light-dark(#ffffff, #0a0a0a);\n  --both: light-dark(#0f766e, #0f766e);\n  --line: light-dark(\n    var(--teal),\n    /* softer, at night */ var(--mint)\n  );\n}\n";
    const pair = (name: string, light: Variable["value"], dark: Variable["value"], codes: [string, string]) => [token(`Colour light/${name}`, light, codes[0]), token(`Colour dark/${name}`, dark, codes[1])];
    const kit = { variables: [...KIT.variables,
      ...pair("page", hex("#ffffff"), hex("#0a0a0a"), ["#fff", "#0a0a0a"]), ...pair("both", hex("#0f766e"), hex("#0f766e"), ["#0f766e", "#0f766e"]),
      ...pair("line", { link: "Colour light/teal" }, { link: "Colour dark/mint" }, ["var(--teal)", "var(--mint)"])] } as Kit;
    const files = { "a.css": css };
    expect(plan([["Colour light/page", hex("#fafafa")]], files, kit)).toEqual({ writes: ["a.css:2 #ffffff > #fafafa (Colour light/page)"], left: [] });
    expect(plan([["Colour dark/both", hex("#0d9488")]], files, kit)).toEqual({ writes: ["a.css:3 #0f766e > #0d9488 (Colour dark/both)"], left: [] });
    expect(plan([["Colour light/both", hex("#000000")], ["Colour dark/both", hex("#ffffff")]], files, kit)).toEqual({ writes: ["a.css:3 #0f766e > #000000 (Colour light/both)", "a.css:3 #0f766e > #ffffff (Colour dark/both)"], left: [] });
    expect(plan([["Colour dark/line", { tie: "Colour dark/teal" }]], files, kit)).toEqual({ writes: ["a.css:6 var(--mint) > var(--teal) (Colour dark/line)"], left: [] });
    const { writes } = planTokens([{ key: "Colour light/both", now: hex("#000000") }, { key: "Colour dark/both", now: hex("#ffffff") }, { key: "Colour dark/line", now: { tie: "Colour dark/teal" } }], kit, new Map(Object.entries(files)));
    expect(written(css, writes)).toBe(css.replace("(#0f766e, #0f766e)", "(#000000, #ffffff)").replace("var(--mint)", "var(--teal)"));
  });

  test.each([
    ["/**\n * Do not edit directly, this file was auto-generated.\n */\n", 8],
    ["/* AUTO-GENERATED FILE */\n/* To modify tokens, edit config.ts */\n", 7],
    ["\n// @generated\n", 7],
    ["/* Generated by our tokens' script. */ ", 5],
  ])("a stylesheet that starts with %j is made by a build, and isn't written", (head, line) => {
    const made = { "src/made.scss": `${head}${CSS}` };
    expect(plan([["Size and type/gap", 10]], made)).toEqual({ writes: [], left: [`Size and type/gap: src/made.scss:${line} sets --gap, and that file says it isn't to be edited by hand. Change the value in what the file is made from, or the next build takes it back. Other tokens may take theirs from it there.`] });
    // One file for each theme, with the sizes in both.
    const each = { "src/dark.css": `${head}${CSS}`, "src/light.css": `${head}${CSS}` };
    expect(plan([["Size and type/gap", 10]], each).left).toEqual([`Size and type/gap: src/dark.css:${line} and src/light.css:${line} set --gap, and those files say they aren't to be edited by hand. Change the value in what the files are made from, or the next build takes it back. Other tokens may take theirs from it there.`]);
    // Nor is a new token sent there.
    const { made: [its] } = planTokens([{ key: "own/Size and type/gap-large", now: 24 }], KIT, new Map(Object.entries(made)));
    expect(its.beside).toBe("--gap");
    // Beside those whose names start most as its does: what a system calls all of them by says nothing.
    const all = { variables: [...KIT.variables, token("Size and type/acme-gap-small", 4, "4px"), token("Size and type/acme-gap-large", 9, "9px"), token("Size and type/acme-line", 1, "1px")] } as Kit;
    expect(planTokens([{ key: "own/Size and type/acme/gap/huge", now: 24 }], all, new Map(Object.entries(made))).made[0]).toMatchObject({ css: "--acme-gap-huge", beside: "--acme-gap-large" });
    // The one that a person writes is meant, where that is a stylesheet too.
    expect(plan([["Size and type/gap", 10]], { ...made, "src/tokens.css": CSS })).toEqual({ writes: ["src/tokens.css:5 0.5rem > 0.625rem (Size and type/gap)"], left: [] });
  });

  test("a stylesheet that says further down how one of its values was generated is written", () => {
    expect(plan([["Size and type/gap", 10]], { "a.css": `/* Our tokens. */\n${CSS}/* The scale above was generated by a script once. */` }).writes).toHaveLength(1);
  });

  test("two places with the same value, or none, are named and left", () => {
    const twice = { "src/a.css": CSS, "src/b.css": ":root { --gap: .5rem }" };
    expect(plan([["Size and type/gap", 10]], twice).left).toEqual(["Size and type/gap: --gap has this value in 2 places, src/a.css:5 and src/b.css:1, and which of them is meant can't be told from here."]);
    expect(plan([["Size and type/gap", 10]], { "src/a.css": CSS.replace("0.5rem", "0.6rem") }).left).toEqual(["Size and type/gap: src/a.css:5 has --gap, but as 0.6rem and not .5rem."]);
    expect(plan([["Size and type/gap", 10]], { "src/a.css": "" }).left).toEqual(["Size and type/gap: no stylesheet in the source sets --gap."]);
    expect(plan([["Size and type/gap", 10]], { "src/tokens.ts": CSS }).left).toEqual(["Size and type/gap: no stylesheet in the source sets --gap."]);
  });

  test("a value that can't be said in the line's notation is left, with the line", () => {
    const sum = { ...KIT, variables: [token("Size and type/gap", 8, "calc(1rem - 8px)")] } as Kit;
    const { left } = planTokens([{ key: "Size and type/gap", now: 10 }], sum, new Map([["a.css", ":root { --gap: calc(1rem - 8px) }"]]));
    expect(left).toMatchObject([{ keys: ["Size and type/gap"], why: "a.css:1 gives --gap as calc(1rem - 8px), which has to be worked out by hand." }]);
    expect(plan([["Colour light/brand", { tie: "Colour dark/mint" }]]).left[0]).toMatch(/^Colour light\/brand: it is tied to a token of the dark theme/);
    expect(plan([["Colour light/brand", { tie: "own/Colour light/sun" }]]).left[0]).toMatch(/^Colour light\/brand: it is tied to a token the code doesn't have/);
  });

  // The first colour of a real project was a bare triple, and a new one written like it was no colour where it was used.
  test("a new colour that no other is called like is written as most of the project's are, and says how three bare numbers are used", () => {
    const [bare, whole] = [token("Colour light/danger", hex("#dc2626"), "0 72.2% 50.6%"), token("Colour light/leaf", hex("#16a34a"), "#16a34a")];
    const more = (...all: Variable[]) => planTokens([{ key: "own/Colour light/zone", now: hex("#0d9488") }], { variables: all } as Kit, new Map()).made[0];
    expect(more(bare, whole, token("Colour light/sea", hex("#0ea5e9"), "oklch(0.6847 0.1479 237.32)"))).toMatchObject({ css: "--zone", text: "#0d9488" });
    expect(more(bare, whole)).toMatchObject({ text: "#0d9488" });
    expect(more(bare)).toEqual({ keys: ["own/Colour light/zone"], now: hex("#0d9488"), css: "--zone", text: "174.67 83.85% 31.57%", inside: "hsl()" });
    // One that is called like it says more than all the others do.
    const named = planTokens([{ key: "own/Colour light/danger/soft", now: hex("#0d9488") }], { variables: [whole, token("Colour light/sky", hex("#0ea5e9"), "#0ea5e9"), bare] } as Kit, new Map()).made[0];
    expect(named).toMatchObject({ css: "--danger-soft", text: "174.67 83.85% 31.57%", inside: "hsl()" });
    // What shows of a colour can't be said in three bare numbers.
    expect(more(bare, token("Colour light/rust", hex("#b45309"), "26 90.5% 37.1%"))).toHaveProperty("inside");
    expect(planTokens([{ key: "own/Colour light/zone", now: hex("#0d948880") }], { variables: [bare] } as Kit, new Map()).made[0].text).toBe("#0d948880");
  });

  test("what is written is that value alone", () => {
    const files = new Map([["src/tokens.css", CSS]]);
    const { writes } = planTokens([{ key: "Size and type/gap", now: 10 }, { key: "Colour light/brand", now: hex("#0d9488") }], KIT, files);
    expect(written(CSS, writes)).toBe(CSS.replace("0.5rem", "0.625rem").replace("var(--teal)", "#0d9488"));
  });
});
