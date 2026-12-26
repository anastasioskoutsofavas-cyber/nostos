// The settings SKILL.md shows are what an agent copies, so they have to load and to be right as they stand.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "vitest";
import { checkMaps, LAYER, PART, type MapLayer, type PartMap } from "../../skills/figma-design-system/scripts/parts.mjs";

test("the settings in SKILL.md load and pass the skill's own check", async () => {
  const skill = readFileSync(new URL("../../skills/figma-design-system/SKILL.md", import.meta.url), "utf8");
  const folder = join(mkdtempSync(join(tmpdir(), "skill-")), "figma");
  mkdirSync(folder);
  const file = join(folder, "settings.mjs");
  writeFileSync(file, /```js\n([\s\S]*?)```/.exec(skill)![1]);
  const { default: settings } = await import(/* @vite-ignore */ pathToFileURL(file).href);
  expect(checkMaps(settings.parts)).toEqual([]);
  expect(Object.keys(settings).sort()).toEqual(["build", "dark", "folder", "ground", "out", "parts", "project", "source", "storybook", "version"]);
});

test("SKILL.md names each thing that a part's map and a layer can say", () => {
  const skill = readFileSync(new URL("../../skills/figma-design-system/SKILL.md", import.meta.url), "utf8");
  const [, settings, layer] = skill.split(/^## (?:The settings|A layer)$/m);
  expect(PART.filter((field) => !new RegExp(`\\b${field}\\b`).test(settings + layer))).toEqual([]);
  expect(LAYER.filter((field) => !new RegExp(`^\\|[^|]*\`${field}\``, "m").test(layer))).toEqual([]);
});

test("the map SKILL.md shows for words under a label is one the check takes", () => {
  const skill = readFileSync(new URL("../../skills/figma-design-system/SKILL.md", import.meta.url), "utf8");
  const [, layers] = /^```js\n(layers: \[[\s\S]*?\n\]),\n```$/m.exec(skill)!;
  const tree = new Function(`return { name: "checkbox", kind: "frame", ${layers} };`)() as MapLayer;
  const map: PartMap = { key: "checkbox", name: "Checkbox", level: "Atoms", about: "Yes or no.", looks: { Theme: ["Light", "Dark"] }, story: "forms-checkbox--rest", root: ".checkbox", props: [{ name: "Label", kind: "TEXT", default: "Send me news" }, { name: "Help", kind: "TEXT", default: "Once a month." }], tree };
  expect(checkMaps([map])).toEqual([]);
  expect(tree.layers!.map((l) => l.bare)).toEqual([true, true]);
});

test("SKILL.md says that capitals, or the space between letters, make two text styles of one", () => {
  const skill = readFileSync(new URL("../../skills/figma-design-system/SKILL.md", import.meta.url), "utf8");
  for (const row of [/^\| `style` \|.*$/m, /^\| … has the text style X.*$/m]) expect(row.exec(skill)![0]).toMatch(/capitals.*space between letters/);
});
