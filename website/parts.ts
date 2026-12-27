// What the pages say. Read from the starter each time the website is built: its README, its code, its examples and its kit.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import ts from "typescript";

const starter = new URL("../starter/", import.meta.url);
const text = (path: string | URL) => readFileSync(new URL(path, starter), "utf8");

export type Prop = { name: string; type: string; optional: boolean; default?: string };
/** One of the Storybook's examples. `live`: it can stand on a page among others, for it doesn't open over them. */
export type State = { id: string; says: string; file: string; export: string; width?: string; live: boolean };
export type Tie = { layer: string; what: string; css: string };
/** Figma's own export of a component, all its variants, light above dark. `of` is what it was drawn from, and `is` what the kit has now. */
export type Picture = { width: number; height: number; of: string; is: string };
export type Drawn = { key: string; name: string; looks: Record<string, string[]>; props: { name: string; kind: string; default?: string }[]; ties: Tie[]; picture: Picture };
export type Part = {
  slug: string; level: string; name: string; about: string; preview: boolean;
  /** The parts it is made of or has a place for in Figma, and those it is in itself. */
  holds: string[]; usedIn: string[];
  props: { own: Prop[]; picked: string[] }; states: State[]; files: string[]; tokens: string[]; drawn: Drawn[];
};
/** `figma`: its variable, and what that is in the kit. A colour is two of them, in light and in dark. */
export type Token = { css: string; value: string; figma?: { name: string; values: string[] }; uses: string[] };
/** Tokens that are changed together, in one panel of the bar. */
export type Family = { slug: string; name: string; about: string; tokens: Token[] };
export type Site = {
  parts: Part[]; levels: { name: string; parts: Part[] }[]; tokens: Token[]; families: Family[];
  /** One colour changed in Figma, as the plugin says it and as the skill does. */
  change: { was: string; now: string; plugin: string; skill: string };
  numbers: { parts: number; components: number; variants: number; variables: number; looks: number };
};

type Field = { tie?: string; value?: unknown };
type Layer = { kind: string; name: string; of?: string; prop?: string; fills?: Field[]; strokes?: Field[]; fields?: Record<string, Field>; style?: string; layers?: Layer[] };
type Component = { key: string; name: string; about: string; story: string; props: (Drawn["props"][number] & { offers?: string[] })[]; variants: { look: Record<string, string>; tree: Layer }[] };
type Variable = { key: string; name: string; css: string; value: string | number | { r: number; g: number; b: number; a: number } };
type Kit = { variables: Variable[]; textStyles: { key: string; fields: Record<string, Field> }[]; components: Component[] };

const pascal = (slug: string) => slug.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase());
const slugOf = (name: string) => name.toLowerCase().replaceAll(" ", "-");

/** Where a part's component is when it shares a file with another, and where its examples are. */
const FILE: Record<string, [file: string, component: string]> = {
  "checkbox-group": ["checkbox/Checkbox", "CheckboxGroup"],
  "radio-group": ["radio/Radio", "RadioGroup"],
  toast: ["toast/Toast", "Toasts"],
};
const fileOf = (slug: string) => FILE[slug] ?? [`${slug}/${pascal(slug)}`, pascal(slug)];
const STORIES: Record<string, string[]> = { button: ["button", "icon-button"], "checkbox-group": ["checkbox"], "radio-group": ["radio"] };
/** What Figma has for a part under another part's name. */
const DRAWN: Record<string, string[]> = { "context-menu": ["menu", "menu-item"] };
const WITH: Record<string, string> = { "icon-button": "button" };
/** Where the component Figma draws is only half of what the part is. */
const ABOUT: Record<string, string> = {
  "context-menu": "The menu of the thing it is put round. A right click opens it, or a long press.",
  slider: "A number to feel out rather than to type, or two of them: from and to.",
};

const parse = (path: string) => ts.createSourceFile("x.tsx", text(path), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

/** What a part takes itself, beside all that Base UI's own takes: read from its type. */
function propsOf(slug: string): Part["props"] {
  const [file, name] = fileOf(slug);
  const types = new Map<string, ts.TypeNode>(), defaults = new Map<string, string>(), own: Prop[] = [], picked: string[] = [];
  for (const s of parse(`src/${file}.tsx`).statements) {
    if (ts.isTypeAliasDeclaration(s)) types.set(s.name.text, s.type);
    if (!ts.isVariableStatement(s)) continue;
    for (const d of s.declarationList.declarations) {
      if (d.name.getText() !== name || !d.initializer || !ts.isArrowFunction(d.initializer)) continue;
      for (const p of d.initializer.parameters) if (ts.isObjectBindingPattern(p.name)) for (const e of p.name.elements) if (e.initializer) defaults.set(e.name.getText(), e.initializer.getText());
    }
  }
  const read = (t: ts.TypeNode): void => {
    if (ts.isIntersectionTypeNode(t)) t.types.forEach(read);
    else if (ts.isTypeLiteralNode(t)) {
      for (const m of t.members) if (ts.isPropertySignature(m)) {
        const said = m.name.getText(), given = defaults.get(said);
        own.push({ name: said, type: m.type!.getText(), optional: !!m.questionToken, ...(given === undefined ? {} : { default: given }) });
      }
    } else if (ts.isTypeReferenceNode(t)) {
      const said = t.typeName.getText(), of = t.typeArguments?.[1];
      if (said === "Pick" && of) for (const l of ts.isUnionTypeNode(of) ? of.types : [of]) picked.push(l.getText().slice(1, -1));
      else if (types.has(said)) read(types.get(said)!);
    }
  };
  const all = types.get(`${name}Props`);
  if (all) read(all);
  return { own, picked };
}

const titleOf = (stories: string) => /export default \{ title: "([^"]+)"/.exec(stories)![1];
/** As Storybook names an example, from the name it is exported by, and the address it gives it. */
const nameOf = (exported: string) => exported.replace(/(.)([A-Z][a-z])/g, "$1 $2").replace(/([a-z])([A-Z])/g, "$1 $2");
const idOf = (title: string, exported: string) => [title, nameOf(exported)].map((x) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-")).join("--");
/** These stand open over whatever is round them. */
const OVER = ["dialog", "alert-dialog", "drawer", "popover", "tooltip", "toast"], OPEN = ["Open", "Above", "Elsewhere", "Gone"];

function statesOf(slug: string): State[] {
  return (STORIES[slug] ?? [slug]).flatMap((file) => {
    const src = parse(`stories/${file}.stories.tsx`), all = src.getText(), title = titleOf(all), width = /export default \{[^\n]*width: "([^"]+)"/.exec(all)?.[1];
    return src.statements.flatMap((s) => {
      if (!ts.isVariableStatement(s) || !s.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return [];
      const d = s.declarationList.declarations[0], code = d.initializer!.getText(), exported = d.name.getText(), radios = code.match(/<Radio /g)?.length ?? 0;
      // A mark and a group of them share their examples: each takes those that show it.
      if (file === "checkbox" && code.includes("CheckboxGroup") !== (slug === "checkbox-group")) return [];
      if (file === "radio" && (exported.startsWith("Group") || radios > 1) !== (slug === "radio-group")) return [];
      const name = nameOf(exported), live = slug === "collapsible" || !(/defaultOpen/.test(code) || OVER.includes(slug) || OPEN.includes(name));
      return [{ id: idOf(title, exported), says: file === "icon-button" ? `Icon button, ${name.toLowerCase()}` : name[0] + name.slice(1).toLowerCase(), file, export: exported, ...(width ? { width } : {}), live }];
    });
  });
}

function changeOf(tokens: string[]) {
  const line = tokens.findIndex((l) => l.includes("--accent:")), was = /#\w+/.exec(tokens[line])![0], now = "#7c3aed";
  return { was, now, plugin: `accent in light goes from ${was} to ${now}`, skill: `--accent goes from ${was} to ${now} in the light theme, in src/tokens.css:${line + 1}` };
}

/** The files a part is, with all they bring along: what to take when only this one is wanted. */
function filesOf(slug: string) {
  const src = new URL("src/", starter), seen: string[] = [];
  const there = (u: URL) => [u, new URL(`${u}.tsx`), new URL(`${u}.ts`)].find((x) => existsSync(x) && !statSync(x).isDirectory())!;
  const read = (url: URL) => {
    const at = url.pathname.slice(src.pathname.length);
    if (seen.includes(at)) return;
    seen.push(at);
    for (const [, to] of readFileSync(url, "utf8").matchAll(/^(?:import|export)[^"\n]*"(\.[^"]+)";/gm)) read(there(new URL(to, url)));
  };
  read(there(new URL(fileOf(slug)[0], src)));
  return seen;
}

const FIELDS: Record<string, string> = {
  minHeight: "Height", height: "Height", width: "Width", minWidth: "Least width", paddingLeft: "Room at the sides", paddingTop: "Room above and below",
  itemSpacing: "Gap", counterAxisSpacing: "Gap", cornerRadius: "Corners", opacity: "Opacity",
};

const FAMILIES: [name: string, of: RegExp, about: string][] = [
  ["Colours", /^--(paper|ink|line$|line-strong|track|accent|on-accent|danger|focus)/, "Named by what they are for, each with a value for light and one for dark."],
  ["Type", /^--(font|text|line|weight)/, "One font in three sizes, each with its line height, and two weights."],
  ["Space", /^--(space|control|mark)/, "The gaps, the height of what you press, and the size of a checkbox or a radio."],
  ["Shape", /^--(radius|shade|veil|opacity)/, "What lies behind a dialog, the shadow, the corners, and how faint a part is that’s switched off."],
  ["Motion", /^--(time|ease)/, "How long things move, and the curve they move on."],
];
/** As Figma shows it: a colour that lets something through says how much of it there is. */
const shownAs = ({ value: v }: Variable) => {
  if (typeof v !== "object") return String(v);
  const hex = `#${[v.r, v.g, v.b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("")}`;
  return v.a < 1 ? `${hex} ${Math.round(v.a * 100)}%` : hex;
};

export function read(): Site {
  const kit: Kit = JSON.parse(text("figma/kit/kit.json"));
  const pictures: Record<string, { width: number; height: number; of: string }> = JSON.parse(readFileSync(new URL("pictures/figma.json", import.meta.url), "utf8"));
  const cssOf = new Map(kit.variables.map((v) => [v.key, v.css])), styles = new Map(kit.textStyles.map((s) => [s.key, Object.values(s.fields).flatMap((f) => f.tie ?? [])]));

  /** The values of a component's first look, each beside the token it is tied to. */
  const tiesOf = (c: Component) => {
    const ties: Tie[] = [];
    const say = (layer: string, what: string, tie?: string) => {
      const css = tie && cssOf.get(tie);
      if (css && !ties.some((t) => t.layer === layer && t.what === what && t.css === css)) ties.push({ layer, what, css });
    };
    const walk = (l: Layer) => {
      for (const f of l.fills ?? []) say(l.name, l.kind === "text" ? "Words" : "Fill", f.tie);
      for (const f of l.strokes ?? []) say(l.name, "Line", f.tie);
      for (const [k, f] of Object.entries(l.fields ?? {})) if (FIELDS[k]) say(l.name, FIELDS[k], f.tie);
      l.layers?.forEach(walk);
    };
    walk(c.variants[0].tree);
    return ties;
  };
  /** All that any look of a component is tied to. */
  const usedBy = (c: Component) => {
    const found = new Set<string>();
    JSON.stringify(c.variants, (key, value) => {
      if ((key === "tie" || key === "style") && typeof value === "string") for (const tie of styles.get(value) ?? [value]) if (cssOf.has(tie)) found.add(cssOf.get(tie)!);
      return value;
    });
    return found;
  };

  const levels = [...text("README.md").matchAll(/^- \*\*([^*]+):\*\* (.+)$/gm)].map(([, name, all]) => ({ name, names: all.split(", ") }));
  const previews = /^(.+) are still previews in Base UI/m.exec(text("README.md"))?.[1].toLowerCase().split(" and ") ?? [];
  const slugs = levels.flatMap((l) => l.names.map(slugOf));
  const folderOf = new Map(slugs.map((slug) => [titleOf(text(`stories/${(STORIES[slug] ?? [slug])[0]}.stories.tsx`)).toLowerCase().replace(/[^a-z0-9]+/g, "-"), slug]));
  /** A component has the name of its part. Its pieces come from that part's examples. */
  const partOf = (c: Component) => {
    const slug = slugs.includes(c.key) ? c.key : WITH[c.key] ?? folderOf.get(c.story.split("--")[0]);
    if (!slug) throw new Error(`The website doesn't know which part ${c.name} belongs to. Say it in WITH, in website/parts.ts.`);
    return slug;
  };

  /** What stands in a component: its own copies of others, and what a place in it is for. What fills a place for anything is only an example. */
  const heldBy = (c: Component) => {
    const found = new Set(c.props.flatMap((p) => p.offers ?? [])), free = new Set(c.props.filter((p) => p.kind === "SLOT" && !p.offers?.length).map((p) => p.name));
    const walk = (l: Layer) => { if (l.kind === "copy") found.add(l.of!); if (!(l.prop && free.has(l.prop))) l.layers?.forEach(walk); };
    for (const v of c.variants) walk(v.tree);
    return [...found].map((key) => WITH[key] ?? key);
  };

  const lines = [...text("src/tokens.css").split('[data-theme="dark"]')[0].matchAll(/(--[\w-]+): ([^;]+);/g)].map(([, css, value]) => ({ css, value }));
  const parts = levels.flatMap(({ name: level, names }) => names.map((said): Part => {
    const slug = slugOf(said), files = filesOf(slug), main = DRAWN[slug]?.[0] ?? slug;
    const mine = kit.components.filter((c) => (DRAWN[slug] ? DRAWN[slug].includes(c.key) : partOf(c) === slug)).sort((a, b) => Number(b.key === main) - Number(a.key === main));
    const used = new Set(mine.flatMap((c) => [...usedBy(c)])), held = new Set(mine.flatMap(heldBy));
    for (const file of files) if (file.endsWith(".css")) for (const [, css] of text(`src/${file}`).matchAll(/var\((--[\w-]+)\)/g)) used.add(css);
    return {
      slug, level, holds: slugs.filter((s) => s !== slug && held.has(s)), usedIn: [], name: said[0].toUpperCase() + said.slice(1), about: ABOUT[slug] ?? mine[0].about, preview: previews.includes(said.toLowerCase()),
      props: propsOf(slug), states: statesOf(slug), files, tokens: lines.map((t) => t.css).filter((css) => used.has(css)),
      drawn: mine.map((c) => {
        const looks: Record<string, string[]> = {};
        for (const v of c.variants) for (const [axis, value] of Object.entries(v.look)) if (!(looks[axis] ??= []).includes(value)) looks[axis].push(value);
        const picture = pictures[c.key];
        if (!picture) throw new Error(`There is no picture of ${c.name} from Figma: website/pictures/figma/${c.key}.webp, and its size in figma.json.`);
        return { key: c.key, name: c.name, looks, props: c.props.map(({ name, kind, default: words }) => ({ name, kind, ...(words === undefined ? {} : { default: words }) })), ties: tiesOf(c), picture: { ...picture, is: markOf(c) } };
      }),
    };
  }));
  for (const p of parts) p.usedIn = parts.filter((q) => q.holds.includes(p.slug)).map((q) => q.slug);
  const tokens = lines.map(({ css, value }): Token => {
    const those = kit.variables.filter((v) => v.css === css);
    return { css, value, ...(those.length ? { figma: { name: those[0].name, values: those.map(shownAs) } } : {}), uses: parts.filter((p) => p.tokens.includes(css)).map((p) => p.slug) };
  });
  return {
    parts, levels: levels.map(({ name }) => ({ name, parts: parts.filter((p) => p.level === name) })), tokens,
    families: FAMILIES.map(([name, , about]) => ({ slug: name.toLowerCase(), name, about, tokens: tokens.filter((t) => FAMILIES.find(([, of]) => of.test(t.css))?.[0] === name) })),
    change: changeOf(readFileSync(new URL("src/tokens.css", starter), "utf8").split("\n")),
    numbers: {
      parts: parts.length, components: kit.components.length, variants: kit.components.reduce((n, c) => n + c.variants.length, 0),
      variables: kit.variables.length, looks: readdirSync(new URL("looks", starter)).length,
    },
  };
}

/** Changes when what a component looks like does. */
export const markOf = (c: { variants: unknown }) => createHash("sha256").update(JSON.stringify(c.variants)).digest("hex").slice(0, 12);
