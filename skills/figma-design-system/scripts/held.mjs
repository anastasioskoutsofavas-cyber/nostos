// What a thing in Figma holds, when two such values are the same to the eye, and how one is said to a person. The
// plugin and the script that takes changes back to the code both use it, so that they read and say the same.

/** @typedef {import("./kit-format.mjs").Rgba} Rgba */
/**
 * One value: a plain one, a tie to a variable or a style by its key, a gradient by its colours and the way it runs, or a
 * shadow by what it is called and what it has. A tie is `old` when its token has become another kind since: it is to the
 * variable that was the token's.
 * @typedef {null | string | number | boolean | Rgba | { tie: string, old?: true } | { gradient: One[], way: number[] } | { shadow: string, has: One[] }} One
 */
/** What a field holds: one value, or a list of them (fills). @typedef {One | One[]} Held */

/** What words are in when that is no text style of the kit's, or a ground when it is no colour of it. */
export const NONE = "none of the kit's";
/** What a tie leads to that someone deleted. Figma leaves the tie, and no longer says what it was. */
export const DELETED = "one that was deleted";
/** Whether a key is that of a variable or a text style someone made in the file: "own/", what it is among, and its name. @param {string} key */
export const isOwn = (key) => key.startsWith("own/");
/** What someone called one they made, from its key. @param {string} key */
export const ownName = (key) => key.split("/").slice(2).join("/");
/** Whether two names are the same but for how they are written: capitals, and what stands between their words. @param {string} a @param {string} b */
export const isAlike = (a, b) => {
  const [one, other] = [a, b].map((n) => n.toLowerCase().replace(/[\s/._-]+/g, "-").replace(/^-|-$/g, ""));
  return one === other;
};

/** @param {Held} v @returns {v is { tie: string, old?: true }} */
export const isTie = (v) => typeof v === "object" && v !== null && "tie" in v;
/** @param {Held} v @returns {v is Rgba} */
export const isColour = (v) => typeof v === "object" && v !== null && "r" in v;
/** @param {Held} v @returns {v is { gradient: One[], way: number[] }} */
export const isGradient = (v) => typeof v === "object" && v !== null && "gradient" in v;
/** @param {Held} v @returns {v is { shadow: string, has: One[] }} */
export const isShadow = (v) => typeof v === "object" && v !== null && "shadow" in v;

/** Half a step of a colour written in 8 bits, and a hair: one that was brought to the nearest step is still the same. */
const STEP = 1 / 509;
/** How much light a browser may be off by itself as it works out a deep colour: less than a step of the darkest grey. */
const HAIR = 0.00025;
const light = (/** @type {number} */ n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
/** Whether two values are the same to the eye: Figma keeps numbers in 32 bits, so none comes back quite as it went. @param {Held} a @param {Held} b @param {number} [within] @returns {boolean} */
export function same(a, b, within = 0.01) {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= within;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  // What was tied to something someone deleted was so before: nobody changed that.
  if (isTie(a) && isTie(b)) return a.tie === b.tie || a.tie === DELETED || b.tie === DELETED;
  if (isColour(a) && isColour(b)) return Math.abs(a.a - b.a) <= STEP && /** @type {const} */ (["r", "g", "b"]).every((c) => Math.abs(a[c] - b[c]) <= STEP || Math.abs(light(a[c]) - light(b[c])) <= HAIR);
  if (isGradient(a) && isGradient(b)) return same(a.gradient, b.gradient) && same(a.way, b.way);
  if (isShadow(a) && isShadow(b)) return a.shadow === b.shadow && same(a.has, b.has);
  return a === b;
}

const anyTheme = (/** @type {string} */ tie) => tie.replace(/^Colour (light|dark)\//, "Colour/");
/**
 * Whether the code means what someone gave in Figma: the same, or a token that comes to it, where they typed a value, tied
 * it to a token they made, or to the same colour of the other theme.
 * @param {Held} code @param {Held} now @param {(tie: string) => Held | undefined} comesTo @param {number} [within] @returns {boolean}
 */
export function meets(code, now, comesTo, within) {
  if (same(code, now, within)) return true;
  if (Array.isArray(code)) return Array.isArray(now) && code.length === now.length && code.every((v, i) => meets(v, now[i], comesTo));
  if (isGradient(code)) return isGradient(now) && same(code.way, now.way) && meets(code.gradient, now.gradient, comesTo);
  if (isShadow(code)) return isShadow(now) && code.shadow === now.shadow && meets(code.has, now.has, comesTo);
  if (!isTie(code) || (isTie(now) && !isOwn(now.tie) && anyTheme(now.tie) !== anyTheme(code.tie))) return false;
  const [value, theirs] = [comesTo(code.tie), isTie(now) ? comesTo(now.tie) : now];
  return value !== undefined && theirs !== undefined && same(value, theirs, within);
}

/** Whether it is paint that nobody sees: none, or only what is see-through, which keeps a line's room in the code. @param {Held} v */
export const isUnseen = (v) => Array.isArray(v) && v.every((it) => isColour(it) && it.a <= STEP);

/** Whether any of it is tied to what was a token's variable. The code never means that one, though it has the token's key. @param {Held} v @returns {boolean} */
export const isOld = (v) => (Array.isArray(v) ? v.some(isOld) : isTie(v) ? Boolean(v.old) : isGradient(v) ? isOld(v.gradient) : isShadow(v) && isOld(v.has));

/** The keys of all it is tied to. @param {Held} v @returns {string[]} */
export const tiesIn = (v) => (Array.isArray(v) ? v.flatMap(tiesIn) : isTie(v) ? [v.tie] : isGradient(v) ? tiesIn(v.gradient) : isShadow(v) ? tiesIn(v.has) : []);

/** The theme a thing is of: a colour's, or that of the look a layer is in. @param {string} key @returns {string | undefined} */
export function themeOf(key) {
  const [, colours, looks] = /^(?:own\/)?Colour (light|dark)\/|^[^/]+\/(?:.*?, )??Theme=(Light|Dark)(?=[,/]|$)/.exec(key) ?? [];
  return colours ?? looks?.toLowerCase();
}
/** The same with its ties to something else. @param {Held} v @param {(tie: string) => string} to @returns {Held} */
export const retied = (v, to) => {
  /** @param {One} it @returns {One} */
  const each = (it) => (isTie(it) ? { ...it, tie: to(it.tie) } : isGradient(it) ? { ...it, gradient: it.gradient.map(each) } : isShadow(it) ? { ...it, has: it.has.map(each) } : it);
  return Array.isArray(v) ? v.map(each) : each(v);
};
/** The field of a look that someone made: its value is the look of the code's it was made from. */
export const NEW_LOOK = "new look";
/** @param {string} field */
const isLook = (field) => field === "look" || field === NEW_LOOK;
/**
 * A value of one theme's as both say it, so that the same change in both is one: a colour without its theme, and a copy's
 * look, where it is of the theme it is in, as that. `inTheme` is the way back.
 * @param {string} field @param {Held} v @param {string} [theme] @returns {Held}
 */
export function forBoth(field, v, theme) {
  if (!theme) return v;
  if (isLook(field) && typeof v === "string") return v.replace(new RegExp(`(?<=/|, )Theme=${theme}(?=,|$)`, "i"), "Theme=its own");
  return retied(v, (tie) => tie.replace(new RegExp(`^(own/)?Colour ${theme}/`), "$1Colour/"));
}
/** @param {string} field @param {Held} v @param {string} [theme] @returns {Held} */
export function inTheme(field, v, theme) {
  if (!theme) return v;
  if (isLook(field) && typeof v === "string") return v.replace("Theme=its own", `Theme=${theme[0].toUpperCase()}${theme.slice(1)}`);
  return retied(v, (tie) => tie.replace(/^(own\/)?Colour\//, `$1Colour ${theme}/`));
}

/** Several things in a row, as a person says them. @param {readonly string[]} all */
export const listed = (all) => all.join(", ").replace(/, ([^,]*)$/, " and $1");

/** A value as a person reads it: a colour as #ff0000, a tie by its variable's name, and by its theme where that isn't the one it is in. @param {Held} v @param {string} [theme] @returns {string} */
export function say(v, theme) {
  const each = (/** @type {One[]} */ all) => all.map((it) => say(it, theme));
  if (v === null || v === "") return "nothing";
  if (Array.isArray(v)) return each(v).join(" and ") || "nothing";
  if (isTie(v)) {
    const other = /^(?:own\/)?Colour (light|dark)\//.exec(v.tie)?.[1];
    return `${theme && other && other !== theme ? `the ${other} theme's ` : ""}${isOwn(v.tie) ? ownName(v.tie) : v.tie.replace(/^(Colour( light| dark)?|Size and type|style)\//, "")}`;
  }
  if (isColour(v)) {
    const two = (/** @type {number} */ n) => `0${Math.round(n * 255).toString(16)}`.slice(-2);
    return `#${two(v.r)}${two(v.g)}${two(v.b)}${v.a < 1 ? ` at ${Math.round(v.a * 100)}%` : ""}`;
  }
  if (isGradient(v)) return `a gradient from ${each(v.gradient).join(" to ")}`;
  if (isShadow(v)) return `${v.shadow} (${each(v.has).join(", ")})`;
  return typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v);
}

/** Words that come from someone's file or stylesheet, as one short line: nothing in them ends it, or hides. @param {string} words @param {number} [most] */
export function inALine(words, most = 80) {
  const line = words.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ").trim();
  return line.length > most ? `${line.slice(0, most - 1)}…` : line;
}
/** The same in quotes: they are anyone's, and only ever shown. @param {string} words @param {number} [most] */
export const quoted = (words, most) => JSON.stringify(inALine(words, most));

/** @type {Record<string, string>} */
const WORDS = {
  fills: "fill", strokes: "line", effects: "shadow", fontName: "font", cornerSmoothing: "corners' smoothing", characters: "words", itemSpacing: "gap", cornerRadius: "corners", strokeWeight: "line's width", strokeAlign: "line's side", textStyle: "text style",
  paddingLeft: "left padding", paddingRight: "right padding", paddingTop: "top padding", paddingBottom: "bottom padding", visible: "visibility",
  layoutMode: "direction", primaryAxisAlignItems: "alignment along its direction", counterAxisAlignItems: "alignment across its direction", layoutSizingHorizontal: "horizontal resizing", layoutSizingVertical: "vertical resizing",
  clipsContent: "clip content", strokesIncludedInLayout: "line in the layout", insetX: "distance left and right", insetY: "distance above and below",
  textAutoResize: "resizing", textTruncation: "truncation", textAlignHorizontal: "text alignment", textCase: "case", textDecoration: "decoration",
};
/** What a person calls a field. What a copy sets has the name of its part's property. @param {string} field */
export const wordFor = (field) => WORDS[field] ?? (field.startsWith("set ") ? field.slice(4) : field.includes(" ") ? field : field.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`));
/** Whether that word is said of several. @param {string} word */
export const isMany = (word) => /^(words|corners|constraints|max lines)$/.test(word);

/** How a copy resizes that doesn't fill its row: as its part, whatever the code makes that. */
export const PART = "PART";
/** What Figma's panel calls its constants, where that isn't the same in small letters. @type {Record<string, string>} */
const CHOICES = {
  MIN: "start", MAX: "end", HUG: "hug contents", FILL: "fill container", [PART]: "the part's own", WIDTH_AND_HEIGHT: "auto width", HEIGHT: "auto height", "textAutoResize NONE": "fixed size", TRUNCATE: "fixed size", DISABLED: "off", ENDING: "on", ORIGINAL: "as typed", UPPER: "uppercase", LOWER: "lowercase", TITLE: "title case", true: "on", false: "off",
};
/** @type {Record<string, string>[]} */
const PINNED = [{ MIN: "left", MAX: "right", STRETCH: "left and right" }, { MIN: "top", MAX: "bottom", STRETCH: "top and bottom" }];
const CHOSEN = /^(layoutMode|layoutSizing.*|(primary|counter)AxisAlignItems|clipsContent|strokesIncludedInLayout|strokeAlign|constraints|text(AutoResize|Truncation|AlignHorizontal|Case|Decoration)|lineHeight)$/;
/** A field's value as a person reads it. @param {string} field @param {Held} v @param {string} [theme] */
export function told(field, v, theme) {
  if (isLook(field) && typeof v === "string") {
    const look = v.replace(/Theme=its own(, )?/, "").replace(/(\/|, )$/, "");
    // The part is the same as that of the look it is said of.
    return field === "look" ? look : look.replace(/^[^/]+(\/|$)/, "");
  }
  if ((typeof v !== "string" && typeof v !== "boolean") || !CHOSEN.test(field)) return say(v, theme);
  return String(v).replace(/\b([A-Z_]+|true|false)\b/g, (c, _, at) => (field === "constraints" ? `${PINNED[at ? 1 : 0][c] ?? c.toLowerCase()}${at ? "" : ","}` : CHOICES[`${field} ${c}`] ?? CHOICES[c] ?? c.toLowerCase().replace(/_/g, " ")));
}

/**
 * A value as someone reads it who didn't give it: what the code has is said by its own name, what Figma calls its choices
 * in a person's words. The rest can be anyone's words, so it stands in quotes.
 * @param {string} field @param {Held} v @param {(key: string) => string | undefined} nameOf what the code calls a token, a text style or a look @param {string} [theme]
 * @returns {string}
 */
export function toldOf(field, v, nameOf, theme) {
  if (isTie(v)) return v.tie === NONE ? NONE : nameOf(v.tie) ?? quoted(say(v));
  if (Array.isArray(v)) return v.map((it) => toldOf("", it, nameOf, theme)).join(" and ") || "nothing";
  if (isGradient(v) || isShadow(v)) return quoted(say(v));
  if (typeof v !== "string") return told(field, v);
  const words = told(field, forBoth(field, v, theme));
  const isChoice = /^[A-Z_]{1,30}( [A-Z_]{1,30})?$/.test(v) && words !== v;
  return isChoice || (isLook(field) && nameOf(v) !== undefined) ? words : quoted(words);
}

/** What came with a change, after it. @param {Record<string, Held>} along @param {(field: string, v: Held) => string} value */
export function withIt(along, value) {
  const all = Object.entries(along).map(([f, v]) => `${wordFor(f)} ${value(f, v)}`);
  return all.length ? `, with ${listed(all)}` : "";
}

/**
 * What was changed in a thing, after its name.
 * @param {{ field: string, was: Held, now: Held, along?: Record<string, Held> }} change @param {(field: string, v: Held) => string} value how a value is said
 */
export function changeSaid({ field, was, now, along = {} }, value) {
  if (field === "layer") return " was deleted";
  if (field === NEW_LOOK) return [" is new", value(field, now)].filter(Boolean).join(", made from ");
  // A token always has a value: one that had none wasn't there.
  if (!field && was === null) return ` is new: ${value(field, now)}`;
  const word = wordFor(field);
  return `${field ? `: ${word}` : ""} ${isMany(word) ? "go" : "goes"} from ${value(field, was)} to ${value(field, now)}${withIt(along, value)}`;
}
