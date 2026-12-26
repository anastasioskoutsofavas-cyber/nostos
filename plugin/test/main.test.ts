// The plugin's own side of the window: what it answers, and that what a person says yes to is what is done.
import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { readList } from "../../skills/figma-design-system/scripts/changes.mjs";
import { keyOf } from "../src/keys.ts";
import { standIn } from "./figma.ts";

vi.setConfig({ testTimeout: 120_000 }); // only for what hangs: a slow computer needs its time

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const kit = JSON.parse(readFileSync(new URL("./example/kit.json", import.meta.url), "utf8"));

test("what a person changes after the plan was read is in a new plan, and nothing is drawn until they say yes to that", async () => {
  const answers: Any[] = [];
  const { figma } = standIn();
  (globalThis as Any).figma = Object.assign(figma, { showUI() {}, commitUndo() {}, viewport: { scrollAndZoomIntoView() {} }, ui: { postMessage: (m: Any) => void (m.say === "step" || answers.push(m)) } });
  (globalThis as Any).__html__ = "";
  await import("../src/main.ts");
  const ask = async (message: object) => {
    await (figma as Any).ui.onmessage(message);
    return answers.splice(0);
  };
  const drawn = (key: string): Any => (figma.root.children[0] as Any).findOne((n: Any) => keyOf(n) === key);

  expect(await ask({ ask: "plan", kit: JSON.stringify(kit) })).toMatchObject([{ say: "plan", drawn: false }]);
  expect(await ask({ ask: "draw" })).toMatchObject([{ say: "drawn" }]);

  const next = structuredClone(kit);
  Object.assign(next.variables.find((v: Any) => v.key === "Size and type/space/3"), { value: 14, code: "14px" });
  const [first] = await ask({ ask: "plan", kit: JSON.stringify(next) });
  expect(first).toMatchObject({ say: "plan", changes: [{ what: "change", says: "space/3 in Size and type goes from 12 to 14" }] });
  expect(first.again).toBeFalsy();

  const look = drawn("chip/Theme=Light, Fill=Step");
  look.fills = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }];
  const [second, ...rest] = await ask({ ask: "draw" });
  expect(rest).toEqual([]);
  expect(second).toMatchObject({ say: "plan", again: true, changes: [{ says: "space/3 in Size and type goes from 12 to 14" }, { what: "yours", says: expect.stringMatching(/^Chip, Theme=Light, Fill=Step: fill was changed by hand .* to #ff0000$/) }] });
  expect(look.fills[0].color).toEqual({ r: 1, g: 0, b: 0 });

  // What was drawn is counted, and what stays theirs isn't.
  expect(await ask({ ask: "draw" })).toMatchObject([{ say: "drawn", changes: 1 }]);
  expect(look.fills[0].color).toEqual({ r: 1, g: 0, b: 0 });
  expect(await ask({ ask: "plan", kit: JSON.stringify(next) })).toMatchObject([{ say: "plan", changes: [{ what: "yours" }] }]);
});

test("what someone changed is handed over in words and as a file, and goes only after a yes to what goes", async () => {
  const answers: Any[] = [];
  const { figma } = standIn();
  (globalThis as Any).figma = Object.assign(figma, { showUI() {}, commitUndo() {}, viewport: { scrollAndZoomIntoView() {} }, ui: { postMessage: (m: Any) => void (m.say === "step" || answers.push(m)) } });
  (globalThis as Any).__html__ = "";
  vi.resetModules();
  await import("../src/main.ts");
  const ask = async (message: object) => {
    await (figma as Any).ui.onmessage(message);
    return answers.splice(0);
  };
  const text = JSON.stringify(kit);
  await ask({ ask: "plan", kit: text });
  await ask({ ask: "draw" });
  expect(await ask({ ask: "yours" })).toMatchObject([{ say: "yours", lines: [], stays: [] }]);

  const space = (await figma.variables.getLocalVariablesAsync()).find((v) => keyOf(v) === "Size and type/space/3") as Any;
  const [mode] = Object.keys(space.valuesByMode);
  space.setValueForMode(mode, 14);
  space.description = "Mine";
  const [yours] = await ask({ ask: "yours" });
  expect(yours).toMatchObject({ say: "yours", lines: ["space/3 goes from 12 to 14"], stays: ["space/3 in Size and type: description was changed by hand"], name: "tasos-design-system-changes.json" });
  expect(readList(yours.text, kit.project)).toEqual(readList(yours.file, kit.project));
  expect(readList(yours.file, kit.project).changes).toEqual([{ keys: ["Size and type/space/3"], field: "", was: 12, now: 14 }]);

  // Without having read what goes, nothing does.
  const [first] = await ask({ ask: "draw", back: true });
  expect(first).toMatchObject({ say: "back", again: true, changes: [{ what: "by hand" }, { what: "by hand" }] });
  expect(space.valuesByMode[mode]).toBe(14);
  const [back] = await ask({ ask: "back" });
  expect(back).toMatchObject({ say: "back", changes: [{ what: "by hand", says: "space/3 in Size and type was changed by hand from 12 to 14" }, { what: "by hand" }] });
  expect(back.again).toBeFalsy();
  // A plain yes to drawing puts nothing back, though this was read last.
  await ask({ ask: "draw" });
  expect(space.valuesByMode[mode]).toBe(14);
  await ask({ ask: "back" });
  expect(await ask({ ask: "draw", back: true })).toMatchObject([{ say: "drawn", changes: 2, back: true }]);
  expect([space.valuesByMode[mode], space.description]).not.toContain("Mine");
  expect(space.valuesByMode[mode]).toBe(12);
  expect(await ask({ ask: "yours" })).toMatchObject([{ say: "yours", lines: [], stays: [] }]);
});

test("what is the same in several looks of a part is said once, with the looks it is in", async () => {
  const answers: Any[] = [];
  const { figma } = standIn();
  (globalThis as Any).figma = Object.assign(figma, { showUI() {}, commitUndo() {}, viewport: { scrollAndZoomIntoView() {} }, ui: { postMessage: (m: Any) => void (m.say === "step" || answers.push(m)) } });
  (globalThis as Any).__html__ = "";
  vi.resetModules();
  await import("../src/main.ts");
  const ask = async (message: object) => {
    await (figma as Any).ui.onmessage(message);
    return answers.splice(0);
  };
  await ask({ ask: "plan", kit: JSON.stringify(kit) });
  await ask({ ask: "draw" });
  const next = structuredClone(kit);
  const chip = next.components.find((c: Any) => c.key === "chip");
  const gap = (value: number) => ({ value, plain: "a number of its own" });
  for (const v of chip.variants) {
    v.tree.fields.paddingTop = gap(6);
    if (v.look.Fill === "Step") v.tree.fields.paddingBottom = gap(4);
  }
  chip.variants[1].tree.fields.itemSpacing = gap(5);
  const [{ changes }] = await ask({ ask: "plan", kit: JSON.stringify(next) });
  const only = Object.entries(chip.variants[1].look).map((p) => p.join("=")).join(", ");
  expect(changes).toEqual([
    { what: "change", says: expect.stringMatching(/^Chip: top padding goes from .* to 6$/) },
    { what: "change", says: expect.stringMatching(/^Chip, Fill=Step: bottom padding goes from .* to 4$/) },
    { what: "change", says: expect.stringMatching(new RegExp(`^Chip, ${only}: gap goes from .* to 5$`)) },
  ]);
  // A yes to it is a yes to all of them.
  expect(await ask({ ask: "draw" })).toMatchObject([{ say: "drawn", changes: chip.variants.length + chip.variants.filter((v: Any) => v.look.Fill === "Step").length + 1 }]);
});
