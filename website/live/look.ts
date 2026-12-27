// The look a visitor makes: one of the starter's three files, and what they changed in it.
import ink from "../../starter/looks/ink.css?raw";
import paper from "../../starter/looks/paper.css?raw";
import soft from "../../starter/looks/soft.css?raw";
import { fileOfFont, FONTS } from "./fonts.ts";

const files = { paper, ink, soft };
type Theme = "light" | "dark";
const TINTS = ["accent", "paper", "ink", "ink-soft", "line", "line-strong", "danger", "focus", "shade", "veil"] as const;
/** Colours changed by hand, in one theme. */
export type Tint = Partial<Record<(typeof TINTS)[number], string>>;

/** What can be changed by a number: from, to, and by how much. Null is what the file says. */
export const RANGES = {
  text: [12, 18, 1], title: [14, 32, 1], lines: [1.2, 1.8, 0.05], body: [400, 500, 50], strong: [500, 700, 50],
  control: [7, 12, 1], mark: [14, 24, 1], corners: [0, 16, 1], faded: [0.3, 0.7, 0.05],
  quick: [0, 400, 20], steady: [0, 600, 20], slow: [0, 1000, 20],
} as const;
export const UNIT = [3, 6, 1] as const;
type Numbers = Record<keyof typeof RANGES, number | null>;

/** Pixels, but for the lines (a part of the text's size), the height of controls (so many units), the weights, and milliseconds. */
export type Look = Numbers & {
  base: keyof typeof files; dark: boolean;
  /** One of `colours`, or the visitor's own. */
  colour: string;
  /** `inter`, one of the computer's own, or one of the open fonts. */
  type: string;
  /** The grid's, in pixels: every space, and the height of what is pressed, is so many of it. */
  unit: number;
  ease: string; light: Tint; night: Tint;
};
export const first: Look = {
  base: "paper", dark: false, colour: "own", type: "inter", unit: 4, ease: "own", light: {}, night: {},
  text: null, title: null, lines: null, body: null, strong: null, control: null, mark: null, corners: null, faded: null, quick: null, steady: null, slow: null,
};

/** The look's own, and four that hold white words in light and dark ones in dark. The second of each is for under the pointer. */
export const colours: Record<string, { name: string; light?: [string, string]; dark?: [string, string] }> = {
  own: { name: "The look’s own" },
  aegean: { name: "Aegean", light: ["#0b4aa9", "#083a86"], dark: ["#8cbcff", "#abceff"] },
  olive: { name: "Olive", light: ["#4c5c14", "#39460f"], dark: ["#bcd070", "#cbdc8c"] },
  clay: { name: "Clay", light: ["#a9380f", "#852b0b"], dark: ["#ff9b73", "#ffb294"] },
  fig: { name: "Fig", light: ["#6b1d56", "#531643"], dark: ["#eaa3d6", "#f1bae1"] },
};
/** How a movement goes. Spring goes a little too far, and comes back. */
export const curves: Record<string, { name: string; as?: string }> = {
  own: { name: "Smooth" },
  sharp: { name: "Sharp", as: "cubic-bezier(0.2, 0, 0, 1)" },
  even: { name: "Even", as: "cubic-bezier(0, 0, 1, 1)" },
  spring: { name: "Spring", as: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
};
/** Letters a computer has already. */
const faces: Record<string, string> = { serif: 'Charter, "Iowan Old Style", Georgia, serif', mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace' };
const has = Object.hasOwn;

const DARK = '[data-theme="dark"]';
const read = (css: string) => new Map([...css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
const said = Object.fromEntries(Object.entries(files).map(([base, css]) => {
  const [light, dark] = css.split(DARK);
  return [base, { light: read(light), dark: read(dark) }];
})) as Record<Look["base"], Record<Theme, Map<string, string>>>;
/** What the file itself says, by token, in light and in dark. */
export const themes = (base: Look["base"]) => said[base];
export const fileOf = (l: Look) => (l.base === "paper" ? "src/tokens.css" : `looks/${l.base}.css`);

// Colours.
const mixed = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex: string) => {
  const [r, g, b] = mixed(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** How well one can be read on the other, from 1 to 21, as WCAG counts it. */
export const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const blend = (a: string, b: string, part: number) => {
  const to = mixed(b);
  return `#${mixed(a).map((v, i) => Math.round(v + (to[i] - v) * part).toString(16).padStart(2, "0")).join("")}`;
};
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/.test(v);
/** The last part of `rgb(… / 0.4)`, in hundredths, and the same colour with another. */
export const partOf = (colour: string) => Math.round(parseFloat(colour.split("/")[1]) * 100);
export const withPart = (colour: string, part: number) => `${colour.split("/")[0]}/ ${part / 100})`;

type Said = Record<string, string | undefined>;
/** An accent, what it is under the pointer, and the words on it: white or black, whichever is clearer. */
function wearing(accent: string): Said {
  const on = contrast(accent, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
  return { accent, "accent-soft": blend(accent, on === "#ffffff" ? "#000000" : "#ffffff", 0.18), "on-accent": on };
}
/** A visitor's own accent is as it is in light, and lighter in dark until it can be read there, unless they gave one for the dark. */
function tones(l: Look, theme: Theme): Said {
  const given = (theme === "dark" ? l.night : l.light).accent;
  if (given) return wearing(given);
  if (!isHex(l.colour)) {
    const c = colours[l.colour][theme];
    return c ? { accent: c[0], "accent-soft": c[1] } : {};
  }
  const ground = l.night.paper ?? said[l.base].dark.get("paper")!;
  let accent = l.colour;
  if (theme === "dark") for (let i = 0; i < 40 && contrast(accent, ground) < 4.5; i++) accent = blend(accent, "#ffffff", 0.1);
  return wearing(accent);
}
/** What was changed by hand, and what goes with it: the grounds that lie on the page's, and the track that is an edge too. */
function tints(l: Look, theme: Theme): Said {
  const by = theme === "dark" ? l.night : l.light, words = by.ink ?? said[l.base][theme].get("ink")!;
  return {
    ...by,
    ...(by.paper && { "paper-soft": blend(by.paper, words, theme === "dark" ? 0.1 : 0.04), "paper-raised": theme === "dark" ? blend(by.paper, words, 0.04) : by.paper }),
    ...(by["line-strong"] && { track: by["line-strong"] }),
  };
}

// Sizes.
const UNITS = { "space-1": 1, "space-2": 2, "space-3": 3, "space-4": 4, "space-6": 6 }, CONTROL = 9;
const rem = (px: number) => (px ? `${px / 16}rem` : "0");
const own = (l: Look, name: string) => parseFloat(said[l.base].light.get(name)!);
const pixels = (l: Look, name: string) => own(l, name) * 16;
export const bodyOf = (l: Look) => l.text ?? pixels(l, "text-body");
export const titleOf = (l: Look) => l.title ?? Math.round((pixels(l, "text-title") * bodyOf(l)) / pixels(l, "text-body"));
export const linesOf = (l: Look) => l.lines ?? Math.round((pixels(l, "line-body") / pixels(l, "text-body")) * 20) / 20;
export const weightOf = (l: Look, of: "body" | "strong") => l[of] ?? own(l, `weight-${of}`);
/** Never lower than what a finger needs. */
const LEAST = 24;
export const controlOf = (l: Look) => Math.max(LEAST, (l.control ?? CONTROL) * l.unit);
/** What the height of controls can be on this grid: from, to, and by how much. */
export const heights = ({ unit }: Look) => [Math.max(RANGES.control[0], Math.ceil(LEAST / unit)) * unit, RANGES.control[1] * unit, unit] as const;
export const markOf = (l: Look) => l.mark ?? pixels(l, "mark");
export const cornersOf = (l: Look) => l.corners ?? pixels(l, "radius-2");
export const fadedOf = (l: Look) => Math.round((l.faded ?? own(l, "opacity-disabled")) * 100);
export const timeOf = (l: Look, of: "quick" | "steady" | "slow") => l[of] ?? own(l, `time-${of}`);

/** One size of text moves all three and their lines; one unit moves every space, and the height of what is pressed. */
function sizes(l: Look): Said {
  const by = bodyOf(l) / pixels(l, "text-body"), open = l.lines === null ? 1 : l.lines / (pixels(l, "line-body") / pixels(l, "text-body")), to: Said = {};
  if (by !== 1) for (const n of ["text-small", "text-body"]) to[n] = rem(Math.round(pixels(l, n) * by));
  if (by !== 1 || open !== 1) for (const n of ["line-small", "line-body"]) to[n] = rem(Math.round(pixels(l, n) * by * open));
  if (titleOf(l) !== pixels(l, "text-title")) to["text-title"] = rem(titleOf(l));
  if (to["text-title"] || open !== 1) to["line-title"] = rem(Math.round((titleOf(l) * pixels(l, "line-title") * open) / pixels(l, "text-title")));
  if (l.unit !== 4) for (const [n, many] of Object.entries(UNITS)) to[n] = rem(many * l.unit);
  if (l.unit !== 4 || l.control !== null) Object.assign(to, { control: rem(controlOf(l)), "control-small": rem(Math.max(LEAST, controlOf(l) - 2 * l.unit)) });
  if (l.corners !== null) Object.assign(to, { "radius-1": rem(l.corners / 2), "radius-2": rem(l.corners), "radius-3": rem(l.corners * 1.5) });
  if (l.mark !== null) to.mark = rem(l.mark);
  if (l.faded !== null) to["opacity-disabled"] = String(l.faded);
  for (const n of ["body", "strong"] as const) if (l[n] !== null) to[`weight-${n}`] = String(l[n]);
  for (const n of ["quick", "steady", "slow"] as const) if (l[n] !== null) to[`time-${n}`] = `${l[n]}ms`;
  to.ease = curves[l.ease].as;
  to.font = has(faces, l.type) ? faces[l.type] : has(FONTS, l.type) ? `"${l.type}", ${FONTS[l.type] === "sans-serif" ? "system-ui, sans-serif" : FONTS[l.type]}` : undefined;
  return to;
}

export type Change = { name: string; was: string; now: string };
/** The lines of the file that a look changes. */
export function changes(l: Look): Record<Theme, Change[]> {
  const those = (theme: Theme, to: Said) => Object.entries(to).flatMap(([name, now]) => {
    const was = said[l.base][theme].get(name);
    return now && was && now !== was ? [{ name, was, now }] : [];
  });
  return { light: those("light", { ...tones(l, "light"), ...tints(l, "light"), ...sizes(l) }), dark: those("dark", { ...tones(l, "dark"), ...tints(l, "dark") }) };
}
export const changed = (l: Look) => { const c = changes(l); return c.light.length + c.dark.length; };
/** What a token comes to in the theme that is on. */
export function valueOf(l: Look, name: string) {
  const c = changes(l), by = (all: Change[]) => all.find((x) => x.name === name)?.now, { light, dark } = said[l.base];
  return (l.dark ? by(c.dark) ?? dark.get(name) : undefined) ?? by(c.light) ?? light.get(name) ?? "";
}
/** The whole file, with the lines that changed in it: what goes into `src/tokens.css`. */
export function fileText(l: Look) {
  const [light, dark] = files[l.base].split(DARK), c = changes(l);
  const put = (css: string, all: Change[]) => all.reduce((s, x) => s.replace(`--${x.name}: ${x.was};`, () => `--${x.name}: ${x.now};`), css);
  return `${put(light, c.light)}${DARK}${put(dark, c.dark)}`;
}
/** The lines of that file for some of its tokens, and those of dark that say something else. */
export function linesFor(l: Look, names: string[]) {
  const [light, dark] = fileText(l).split(DARK).map((css) => { const has = read(css); return names.flatMap((n) => (has.has(n) ? [`  --${n}: ${has.get(n)};`] : [])).join("\n"); });
  return `:root {\n${light}\n}${dark && `\n\n${DARK} {\n${dark}\n}`}`;
}
/** The colours of the file itself, and its letters: the bar wears them, so that it can always be read, and everything in it has its place. */
const OWN = /^(font|paper|ink|line|track|accent|on-accent|danger|focus|shade)(?!-(small|body|title)$)/;
/** What the page puts on for a look: nothing for the first. */
export function worn(l: Look, fonts = "") {
  if (l.base === "paper" && !changed(l)) return "";
  const plain = (theme: Theme) => [...said[l.base][theme]].filter(([n]) => OWN.test(n)).map(([n, v]) => `--${n}:${v}`).join(";"), at = ".make,.popover:has(.panel)";
  const face = has(FONTS, l.type) ? `@font-face{font-family:"${l.type}";src:url("${fonts}${fileOfFont(l.type)}") format("woff2");font-weight:400 700;font-display:swap}` : "";
  return `${face}${fileText(l).replace(/\/\*[^]*?\*\//g, "").replace(/\s+/g, " ")}:root{--m:${rem(l.unit * 6)}}${at}{${plain("light")}}${DARK} :is(${at}){${plain("dark")}}`;
}

/** Only what a look can be, of whatever was kept: another version may have written it, or another hand. */
export function sound(kept: unknown): Look {
  const k = (kept && typeof kept === "object" ? kept : {}) as Record<string, unknown>, look: Look = { ...first };
  const one = (v: unknown, of: object): v is string => typeof v === "string" && has(of, v);
  const within = (v: unknown, [from, to]: readonly number[]): v is number => typeof v === "number" && v >= from && v <= to;
  const clean = (tint: unknown): Tint => {
    const t = (tint && typeof tint === "object" ? tint : {}) as Record<string, unknown>;
    return Object.fromEntries(TINTS.flatMap((n) => {
      const v = t[n], see = n === "shade" || n === "veil";
      return (see ? typeof v === "string" && /^rgb\(\d+ \d+ \d+ \/ [\d.]+\)$/.test(v) : isHex(v)) ? [[n, v]] : [];
    }));
  };
  if (one(k.base, files)) look.base = k.base as Look["base"];
  if (one(k.colour, colours) || isHex(k.colour)) look.colour = k.colour;
  if (one(k.type, faces) || one(k.type, FONTS)) look.type = k.type;
  if (one(k.ease, curves)) look.ease = k.ease;
  if (within(k.unit, UNIT)) look.unit = k.unit;
  look.dark = k.dark === true;
  for (const [n, range] of Object.entries(RANGES) as [keyof Numbers, readonly number[]][]) if (within(k[n], range)) look[n] = k[n];
  return { ...look, light: clean(k.light), night: clean(k.night) };
}

const hsl = (h: number, s: number, l: number) => {
  const part = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); };
  return `#${part(0)}${part(8)}${part(4)}`;
};
const until = (colour: string, on: string, to: string, least: number) => { let c = colour; for (let i = 0; i < 60 && contrast(c, on) < least; i++) c = blend(c, to, 0.06); return c; };
/** Another look by chance, but never one whose words can't be read. */
export function shuffled(dark: boolean): Look {
  const any = <T,>(of: readonly T[]) => of[Math.floor(Math.random() * of.length)], h = Math.random() * 360;
  const day = any(["#ffffff", hsl(h, 0.35, 0.97), hsl((h + 180) % 360, 0.3, 0.96)]), night = hsl(h, 0.12, 0.08);
  return {
    ...first, base: any(["paper", "paper", "soft"] as const), dark, colour: until(hsl(h, 0.45 + Math.random() * 0.4, 0.42), day, "#000000", 4.6),
    type: any(["inter", ...Object.keys(FONTS)]), text: any([13, 14, 15, 16]), title: any([18, 20, 22, 26]), unit: any([3, 4, 4, 5]), corners: any([0, 2, 4, 8, 12, 16]), strong: any([500, 550, 600, 700]),
    ease: any(Object.keys(curves)), ...any([{}, { quick: 80, steady: 140, slow: 220 }, { quick: 180, steady: 320, slow: 480 }]),
    light: { paper: day, ink: hsl(h, 0.2, 0.1), "ink-soft": until(hsl(h, 0.1, 0.4), blend(day, "#000000", 0.06), "#000000", 4.6), line: hsl(h, 0.15, 0.87), "line-strong": until(hsl(h, 0.08, 0.52), day, "#000000", 3.4) },
    night: { paper: night, ink: hsl(h, 0.12, 0.94), "ink-soft": until(hsl(h, 0.08, 0.65), blend(night, "#ffffff", 0.12), "#ffffff", 4.6), line: hsl(h, 0.1, 0.2), "line-strong": until(hsl(h, 0.06, 0.48), night, "#ffffff", 3.4) },
  };
}
