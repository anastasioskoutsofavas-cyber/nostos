// The starter's looks: src/tokens.css is one, and looks/ holds more that can take its place. Each has every value the parts
// are made of, and in each the parts can be read and told apart.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { show, starter, stories } from "./starter.ts";

const more = readdirSync(`${starter}looks`).map((file) => `looks/${file}`).sort();
/** What a look says for the light theme, and what for the dark one. */
const read = (file: string) =>
  [...readFileSync(starter + file, "utf8").matchAll(/^(?::root|\[data-theme="dark"\]) \{([^}]*)\}/gm)].map(([, body]) => Object.fromEntries([...body.matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value])));

test("each look has every value the parts are made of", () => {
  const names = (file: string) => read(file).map((theme) => Object.keys(theme));
  expect(names("src/tokens.css").map((theme) => theme.length > 10)).toEqual([true, true]);
  for (const file of more) expect(names(file)).toEqual(names("src/tokens.css"));
});

test("the look it starts in is there to go back to", () => {
  expect(more).toEqual(["looks/ink.css", "looks/paper.css", "looks/soft.css"]);
  expect(readFileSync(`${starter}looks/paper.css`, "utf8")).toBe(readFileSync(`${starter}src/tokens.css`, "utf8"));
});

/** How far two colours are apart, from 1 to 21, as WCAG counts it. */
function apart(...colours: [string, string]) {
  const [a, b] = colours.map((hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  });
  return Math.max(a, b) / Math.min(a, b);
}

test("in each look a control's edge, the keyboard's ring and what fills a line can be told from what is behind them", () => {
  const pairs = [["--line-strong", "--paper"], ["--line-strong", "--paper-raised"], ["--focus", "--paper"], ["--focus", "--paper-raised"], ["--accent", "--paper-raised"], ["--accent", "--track"]];
  const close = ["src/tokens.css", ...more].flatMap((file) =>
    read(file).flatMap((theme, dark) => pairs.filter(([one, other]) => !(apart(theme[one], theme[other]) >= 3)).map(([one, other]) => `${file}, ${dark ? "dark" : "light"}: ${one} on ${other}`)));
  expect(close).toEqual([]);
});

// Paper is what every other test looks at.
for (const file of more.filter((look) => look !== "looks/paper.css")) {
  for (const theme of ["light", "dark"]) {
    test(`with ${file} every example can be read, ${theme}`, async ({ page }) => {
      test.setTimeout(600_000);
      const wrong: string[] = [];
      for (const id of stories) {
        await show(page, id, theme);
        await page.addStyleTag({ path: starter + file });
        const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        wrong.push(...violations.flatMap((v) => v.nodes.map((n) => `${id}: ${n.target.join(" ")} (${n.any[0]?.message ?? v.help})`)));
      }
      expect(wrong).toEqual([]);
    });
  }
}
