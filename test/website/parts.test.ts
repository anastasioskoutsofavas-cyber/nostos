// What the website says is read from the starter: its README, its code, its examples and its kit.
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { read } from "../../website/parts.ts";

const site = read();
const part = (slug: string) => site.parts.find((p) => p.slug === slug)!;
const kit = JSON.parse(readFileSync(new URL("../../starter/figma/kit/kit.json", import.meta.url), "utf8"));

test("it shows the forty parts of the starter's README, in its groups and its order", () => {
  expect(site.parts).toHaveLength(40);
  expect(site.groups.map((g) => g.name)).toEqual(["Actions", "Forms", "Menus", "Over the page", "Showing"]);
  expect(site.groups[0].parts.map((p) => p.name)).toEqual(["Button", "Toggle", "Toggle group", "Toolbar"]);
  expect(part("otp-field").name).toBe("OTP field");
});

test("every component of the kit belongs to a part, and stands on its page", () => {
  const shown = new Set(site.parts.flatMap((p) => p.drawn.map((d) => d.key)));
  expect(kit.components.map((c: { key: string }) => c.key).filter((key: string) => !shown.has(key))).toEqual([]);
  expect(site.parts.filter((p) => !p.drawn.length).map((p) => p.slug)).toEqual([]);
  expect(part("button").drawn.map((d) => d.key)).toEqual(["button", "icon-button"]);
  expect(part("select").drawn[0].key).toBe("select");
  expect(part("context-menu").drawn.map((d) => d.key)).toEqual(["menu", "menu-item"]);
});

test("every part has one example, and each example is of a part", () => {
  const files = readdirSync(new URL("../../website/examples", import.meta.url)).sort();
  expect(files).toEqual(site.parts.map((p) => `${p.slug}.tsx`).sort());
});

test("a part's page has its properties, states, files and tokens", () => {
  const select = part("select");
  expect(select.about).toMatch(/\.$/);
  expect(select.props.own.map((p) => p.name)).toContain("options");
  expect(select.states.map((s) => s.says)).toEqual(["Rest", "Chosen", "Invalid", "Disabled", "Open", "Elsewhere", "Gone"]);
  expect(select.states.filter((s) => !s.live).map((s) => s.says)).toEqual(["Open", "Elsewhere", "Gone"]);
  expect(select.states[0].id).toBe("forms-select--rest");
  expect(select.files).toContain("select/Select.tsx");
  expect(select.files).toContain("options/options.css");
  expect(select.tokens).toEqual(expect.arrayContaining(["--focus", "--time-quick", "--ease"]));
  expect(part("button").props.own).toEqual([{ name: "kind", type: '"primary" | "secondary" | "quiet"', optional: true, default: '"secondary"' }]);
  expect(part("button").states.map((s) => s.id)).toContain("actions-button--as-a-link");
  expect(part("toast").states.map((s) => s.id)).toEqual(["over-the-page-toast--plain", "over-the-page-toast--error"]);
  expect(site.parts.filter((p) => p.preview).map((p) => p.slug)).toEqual(["password-field", "listbox"]);
  expect(part("checkbox-group").states.map((s) => s.id).every((id) => id.startsWith("forms-checkbox--"))).toBe(true);
});

test("it names all the tokens, each with its variable in Figma, and says of the curve that it has none", () => {
  expect(site.tokens).toHaveLength(40);
  expect(site.tokens.find((t) => t.css === "--text-body")).toMatchObject({ figma: "text/body", value: "0.875rem" });
  expect(site.tokens.filter((t) => !t.figma).map((t) => t.css)).toEqual(["--ease"]);
  expect(site.tokens.filter((t) => !t.uses.length).map((t) => t.css)).toEqual([]);
});

test("its numbers are the kit's", () => {
  expect(site.numbers).toEqual({ parts: 40, components: kit.components.length, variants: kit.components.reduce((n: number, c: { variants: unknown[] }) => n + c.variants.length, 0), variables: kit.variables.length, looks: 3 });
});

test("Figma's pictures show each component of the kit as it is now", () => {
  for (const c of kit.components) {
    const picture = site.parts.flatMap((p) => p.drawn).find((d) => d.key === c.key)!.picture;
    expect(picture.of, `${c.name} was drawn before it changed: export it from Figma again`).toBe(picture.is);
    expect(picture.width).toBeGreaterThan(10);
  }
});
