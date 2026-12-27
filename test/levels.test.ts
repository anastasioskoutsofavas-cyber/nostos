// The parts stand in one order everywhere: atoms, molecules made of those, and organisms, which are whole pieces of a page.
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";

const starter = new URL("../starter/", import.meta.url), text = (path: string) => readFileSync(new URL(path, starter), "utf8");
type Layer = { kind: string; of?: string; layers?: Layer[] };
type Component = { key: string; name: string; level: string; story: string; variants: { tree: Layer }[] };
const { components } = JSON.parse(text("figma/kit/kit.json")) as { components: Component[] };
const LEVELS = ["Atoms", "Molecules", "Organisms"], levelOf = new Map(components.map((c) => [c.name.toLowerCase(), c.level]));
/** In Figma a context menu is the menu itself. */
levelOf.set("context menu", levelOf.get("menu")!);

const copies = (l: Layer): string[] => [...(l.kind === "copy" ? [l.of!] : []), ...(l.layers ?? []).flatMap(copies)];

test("an atom is made of nothing else, and nothing is made of what stands above it", () => {
  const byKey = new Map(components.map((c) => [c.key, c])), wrong: string[] = [];
  for (const c of components) for (const key of new Set(c.variants.flatMap((v) => copies(v.tree)))) {
    const held = byKey.get(key)!;
    if (c.level === "Atoms" || LEVELS.indexOf(held.level) > LEVELS.indexOf(c.level)) wrong.push(`${c.name} (${c.level}) holds ${held.name} (${held.level})`);
  }
  expect(wrong).toEqual([]);
});

test("the README lists the forty parts by the levels they have in Figma", () => {
  const lists = [...text("README.md").matchAll(/^- \*\*([^*]+):\*\* (.+)$/gm)].map(([, level, all]) => ({ level, names: all.split(", ") }));
  expect(lists.map((l) => l.level)).toEqual(LEVELS);
  expect(lists.flatMap((l) => l.names)).toHaveLength(40);
  for (const { level, names } of lists) for (const name of names) expect(levelOf.get(name.toLowerCase()), name).toBe(level);
});

test("the Storybook has them in the same places", () => {
  for (const file of readdirSync(new URL("stories/", starter)).filter((f) => f.endsWith(".stories.tsx") && f !== "start.stories.tsx")) {
    const [, level, name] = /title: "([^/"]+)\/([^"]+)"/.exec(text(`stories/${file}`))!;
    expect(level, name).toBe(levelOf.get(name.toLowerCase()));
  }
  expect(text(".storybook/main.ts")).toContain('order: ["Start", "Atoms", "Molecules", "Organisms"]');
});
