// A token's new value, written where the code gives it: in the one line that does, in the notation that line is in. Of
// anything less certain it says where that is and why, for a person to do.
import { isColour, isOwn, isTie, listed, ownName, quoted } from "./held.mjs";
import { sharedBy } from "./kit-format.mjs";
import { sidesOf, toColour } from "./translate.mjs";

/** @typedef {import("./held.mjs").Held} Held */
/** @typedef {import("./kit-format.mjs").Rgba} Rgba */
/** @typedef {import("./kit-format.mjs").Kit} Kit */
/** @typedef {import("./kit-format.mjs").Variable} Variable */
/** A CSS variable set in a stylesheet: `at` is where its value starts and ends. @typedef {{ name: string, value: string, at: [number, number], line: number }} Declaration */
/** One value in one line, in place of another, and the keys of the tokens that get it. @typedef {{ file: string, line: number, at: [number, number], from: string, to: string, keys: string[] }} Write */
/** What is left for a person, and why. @typedef {{ keys: string[], why: string }} Left */
/**
 * How a token that someone made could be written: a name for it, its value as its neighbours have theirs, with what it is
 * a colour `inside` where that is only three numbers, and the last of
 * those. What can't be told from the code is left out.
 * @typedef {{ keys: string[], now: Held, css?: string, text?: string, inside?: string, beside?: string }} Made
 */

const COMMENT = String.raw`/\*[\s\S]*?\*/`;
/** What a stylesheet starts with, before it says anything to a browser. */
const HEAD = new RegExp(String.raw`^(?:\s|@charset[^;]*;|${COMMENT}|//[^\n]*)*`);
/** Whether a build makes a stylesheet, by what its first lines say. What is written there goes with the next one. @param {string} css */
const isMade = (css) => /\b(?:do not|don't) (?:edit|modify|change)\b|\bauto-?\s?generated\b|\bgenerated (?:by|from|on|with|using)\b|@generated\b/i.test(HEAD.exec(css)?.[0] ?? "");

/**
 * The CSS variables a stylesheet sets, each wherever it is nested.
 * @param {string} css @param {{ lines?: boolean }} [how] `lines`: two slashes start a comment, as in Sass and Less
 * @returns {Declaration[]}
 */
export function declarationsIn(css, { lines = false } = {}) {
  /** @type {Declaration[]} */
  const found = [];
  const blank = `(?:\\s|${COMMENT}${lines ? "|//[^\\n]*" : ""})*`;
  const starts = new RegExp(`^${blank}(--(?:[\\w-]|[^\\x00-\\x7F]|\\\\.)+)${blank}:${blank}`);
  /** Where the statement that is being read starts, where what it says ends so far, and how many brackets are open in it. */
  let from = 0;
  let until = 0;
  let open = 0;
  const close = (/** @type {number} */ to) => {
    const said = css.slice(from, Math.max(from, until));
    const [start, name] = starts.exec(said) ?? [];
    if (start && name) {
      const value = said.slice(start.length).replace(/\s*!\s*important$/i, "");
      const at = from + start.length;
      found.push({ name: name.replace(/\\/g, ""), value, at: [at, at + value.length], line: css.slice(0, from + start.indexOf(name)).split("\n").length });
    }
    from = to + 1;
    open = 0;
  };
  const past = (/** @type {string} */ what, /** @type {number} */ i) => {
    const end = css.indexOf(what, i);
    return end < 0 ? css.length : end + what.length;
  };
  for (let i = 0; i < css.length; ) {
    const c = css[i];
    if (css.startsWith("/*", i)) {
      i = past("*/", i + 2);
      continue;
    }
    if (lines && css.startsWith("//", i)) {
      i = past("\n", i);
      continue;
    }
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === "\\") i += 2;
    else if (c === '"' || c === "'") {
      for (i++; i < css.length && css[i] !== c; i++) if (css[i] === "\\") i++;
      i++;
    } else if (/^url\(\s*[^\s"']/i.test(css.slice(i, i + 20))) i = past(")", i);
    else {
      if ("([".includes(c)) open++;
      else if (")]".includes(c)) open--;
      // A brace in a variable's value belongs to it. Any other starts a block, and what stood before it says which.
      else if (c === "{") {
        if (starts.test(css.slice(from, i))) open++;
        else [from, open] = [i + 1, 0];
      } else if (c === "}" && open > 0) open--;
      else if (c === "}" || (c === ";" && open <= 0)) close(i);
      i++;
    }
    until = i;
  }
  close(css.length);
  return found;
}

/** The names of colours that a build puts in place of others, or others of them. @type {Record<string, string>} */
const NAMES = { white: "#ffffff", black: "#000000", transparent: "#00000000" };
const NUMBER = String.raw`-?(?:\d+\.?\d*|\.\d+)`;
/** A colour by its three numbers and what shows of it: rgb(), hsl(), oklch(), or the three inside an hsl() alone, as many projects keep them. */
const PARTS = new RegExp(String.raw`^(?:(rgb|hsl|oklch)a?\(\s*)?(${NUMBER})(%|deg)?([\s,]+)(${NUMBER})(%?)([\s,]+)(${NUMBER})(%|deg)?(?:(\s*[,/]\s*)(${NUMBER})(%?))?\s*(\)?)$`, "i");

/** @param {number} h @param {number} s @param {number} l */
const fromHsl = (h, s, l) => {
  const [r, g, b] = [0, 8, 4].map((n) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
  return { r, g, b };
};
/** @param {Rgba} c @returns {[number, number, number]} */
const toHsl = ({ r, g, b }) => {
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [l, d] = [(most + least) / 2, most - least];
  if (d < 1e-6) return [0, 0, l];
  const h = most === r ? ((g - b) / d + 6) % 6 : most === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
};
/** Oklch as the CSS standard works it out: a colour's light, what the eye's three cones make of it, and those as lightness and two opposites. */
const LIGHT = { to: [[506752 / 1228815, 87881 / 245763, 12673 / 70218], [87098 / 409605, 175762 / 245763, 12673 / 175545], [7918 / 409605, 87881 / 737289, 1001167 / 1053270]], from: [[12831 / 3959, -329 / 214, -1974 / 3959], [-851781 / 878810, 1648619 / 878810, 36519 / 878810], [705 / 12673, -2585 / 12673, 705 / 667]] };
const CONES = { to: [[0.819022437996703, 0.3619062600528904, -0.1288737815209879], [0.0329836539323885, 0.9292868615863434, 0.0361446663506424], [0.0481771893596242, 0.2642395317527308, 0.6335478284694309]], from: [[1.2268798758459243, -0.5578149944602171, 0.2813910456659647], [-0.0405757452148008, 1.112286803280317, -0.0717110580655164], [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816]] };
const LAB = { to: [[0.210454268309314, 0.7936177747023054, -0.0040720430116193], [1.9779985324311684, -2.42859224204858, 0.450593709617411], [0.0259040424655478, 0.7827717124575296, -0.8086757549230774]], from: [[1, 0.3963377773761749, 0.2158037573099136], [1, -0.1055613458156586, -0.0638541728258133], [1, -0.0894841775298119, -1.2914855480194092]] };
/** @param {number[][]} rows @param {number[]} v */
const times = (rows, v) => rows.map((row) => row.reduce((sum, n, i) => sum + n * v[i], 0));
/** @param {number} l @param {number} c @param {number} h */
const fromOklch = (l, c, h) => {
  const turn = (h * Math.PI) / 180;
  const cones = times(LAB.from, [l, c * Math.cos(turn), c * Math.sin(turn)]);
  const [r, g, b] = times(LIGHT.from, times(CONES.from, cones.map((n) => n ** 3))).map((n) => Math.min(1, Math.max(0, n <= 0.0031308 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - 0.055)));
  return { r, g, b };
};
/** @param {Rgba} colour @returns {[number, number, number]} */
const toOklch = ({ r, g, b }) => {
  const light = [r, g, b].map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  const [l, a, z] = times(LAB.to, times(CONES.to, times(LIGHT.to, light)).map(Math.cbrt));
  const c = Math.hypot(a, z);
  // A grey has no hue, and what is left of one is only what the sums are off by.
  return c < 0.0005 ? [l, 0, 0] : [l, c, ((Math.atan2(z, a) * 180) / Math.PI + 360) % 360];
};

/** What a colour in a stylesheet is; nothing for a notation this doesn't write. @param {string} code @returns {Rgba | undefined} */
export function colourIn(code) {
  const text = NAMES[code.trim().toLowerCase()] ?? code.trim();
  const plain = toColour(text);
  if (plain) return plain;
  const m = PARTS.exec(text);
  if (!m || (m[1] ? !m[13] : m[13] || !m[6] || !m[9])) return;
  const n = (/** @type {number} */ at, whole = 1) => (Number(m[at]) / (m[at + 1] === "%" ? 100 : 1)) * (m[at + 1] === "%" ? whole : 1);
  const a = m[11] === undefined ? 1 : n(11);
  const kind = (m[1] ?? "hsl").toLowerCase();
  if (kind === "oklch") return { ...fromOklch(n(2), n(5, 0.4), Number(m[8])), a };
  if (kind === "hsl") return { ...fromHsl(Number(m[2]), Number(m[5]) / 100, Number(m[8]) / 100), a };
  return { r: n(2, 255) / 255, g: n(5, 255) / 255, b: n(8, 255) / 255, a };
}

/** Whether a colour is only the three numbers of an hsl(), which is a colour nowhere but inside one. @param {string | undefined} code */
const isBare = (code) => {
  const m = PARTS.exec(code ?? "");
  return Boolean(m && !m[1]);
};

/** A number as a person writes it. @param {number} n @param {number} most how many digits after the point */
const short = (n, most) => String(Number(n.toFixed(most)) || 0);

/** A colour in the notation another is in. @param {string} code @param {Rgba} now @returns {string | undefined} */
function colourAs(code, now) {
  const named = NAMES[code.toLowerCase()];
  const hex = /^#([\da-f]{3,8})$/i.exec(named ?? code)?.[1];
  if (hex) {
    const two = (/** @type {number} */ n) => `0${Math.round(n * 255).toString(16)}`.slice(-2);
    const long = [now.r, now.g, now.b, ...(now.a < 1 ? [now.a] : [])].map(two);
    const text = hex.length < 5 && long.every(([a, b]) => a === b) ? long.map(([a]) => a).join("") : long.join("");
    return `#${/[A-F]/.test(hex) ? text.toUpperCase() : text}`;
  }
  const m = PARTS.exec(code);
  // After a bare triple the code can put an opacity of its own, and has no place for a second.
  if (!m || !colourIn(code) || (!m[1] && m[11] === undefined && now.a < 1)) return;
  const [, kind = "hsl", , one = "", first, , two = "", second, , three = "", slash, , shown = ""] = m;
  const of = { rgb: [now.r, now.g, now.b], hsl: toHsl(now), oklch: toOklch(now) }[kind.toLowerCase()] ?? [];
  /** How a number is counted without a unit, and what is all of it with a "%". @type {[number, number][]} */
  const counts = kind.toLowerCase() === "rgb" ? [[255, 1], [255, 1], [255, 1]] : kind.toLowerCase() === "hsl" ? [[1, 1], [100, 1], [100, 1]] : [[1, 1], [1, 0.4], [1, 1]];
  const units = [one, two, three];
  const name = /^\w+\(\s*/.exec(code)?.[0] ?? "";
  const before = slash ?? (first.includes(",") ? first : " / ");
  const last = slash || now.a < 1 ? `${before}${shown ? `${short(now.a * 100, 1)}%` : short(now.a, 3)}` : "";
  const written = (/** @type {number} */ digits) => {
    const [a, b, c] = of.map((n, i) => {
      const [count, whole] = counts[i];
      if (units[i] === "%") return `${short((n / whole) * 100, digits)}%`;
      // Lightness and chroma go from nothing to one or less: two digits more say as much as a "%" does.
      return `${short(n * count, count === 255 ? 0 : digits + (kind.toLowerCase() === "oklch" && i < 2 ? 2 : 0))}${units[i]}`;
    });
    return `${name}${a}${first}${b}${second}${c}${last}${name ? ")" : ""}`;
  };
  // As few digits as bring the same colour back: a deep one is a step off with two.
  for (let digits = 0; digits < 6; digits++) {
    const c = colourIn(written(digits));
    if (c && /** @type {const} */ (["r", "g", "b"]).every((n) => Math.abs(c[n] - now[n]) < 0.2 / 255)) return written(digits);
  }
  return written(6);
}

/**
 * A value written as the code writes the one it takes the place of; nothing when that has to be worked out by hand.
 * @param {string} code @param {Held} was what the code comes to in Figma: it says how the two count, such as 16 to a rem @param {Held} now
 * @returns {string | undefined}
 */
export function inNotation(code, was, now) {
  const text = code.trim();
  const as = () => {
    if (isColour(now)) return colourAs(text, now);
    const [, number, unit] = new RegExp(`^(${NUMBER})([a-z]*)$`, "i").exec(text) ?? [];
    if (typeof now !== "number" || typeof was !== "number" || !was || !Number(number)) return;
    return `${short((now / was) * Number(number), 4)}${unit}`;
  };
  // A project that writes .5 has no 0.5.
  const leaves = /(?<![\d.])\.\d/.test(text) && !/(?<![\d.])0\.\d/.test(text);
  return leaves ? as()?.replace(/(?<![\d.])0\./g, ".") : as();
}

/** Without what a build may write another way: comments, room, zeros before a point, one kind of quotes, a time in seconds. @param {string} code */
const bare = (code) =>
  code.replace(new RegExp(COMMENT, "g"), "").replace(/'/g, '"').replace(/\s+/g, " ").replace(/\s*([,/()])\s*/g, "$1").trim()
    .replace(new RegExp(`(?<![\\w#.-])(${NUMBER})(m?s)\\b`, "gi"), (_, n, unit) => `${short(Number(n) * (unit.length > 1 ? 1 : 1000), 3)}ms`)
    .replace(new RegExp(`(?<![\\w#.-])${NUMBER}`, "g"), (n) => String(Number(n)));
/** Whether two pieces of CSS say the same: a build may write a colour another way than the source, and then in steps of 255. @param {string} a @param {string} b */
function alike(a, b) {
  if (bare(a) === bare(b)) return true;
  const [one, other] = [colourIn(a), colourIn(b)];
  return Boolean(one && other) && /** @type {const} */ (["r", "g", "b", "a"]).every((c) => Math.abs(/** @type {Rgba} */ (one)[c] - /** @type {Rgba} */ (other)[c]) < 0.51 / 255);
}

/**
 * Which lines give the changed tokens their values, and what to write in each. Only a line that is certain is written: one
 * place has the value the token has, all tokens it gives that value to were changed alike, and its notation can say the new one.
 * @param {{ key: string, now: Held }[]} changes @param {Pick<Kit, "variables">} kit the code as it is @param {ReadonlyMap<string, string>} files the source, by its paths
 * @returns {{ writes: Write[], left: Left[], made: Made[] }}
 */
export function planTokens(changes, kit, files) {
  const tokens = new Map(kit.variables.map((v) => [v.key, v]));
  const now = new Map(changes.map((c) => [c.key, c.now]));
  const set = [...files].filter(([file]) => /\.(css|scss|less|pcss)$/.test(file)).flatMap(([file, css]) => {
    const byBuild = isMade(css);
    return declarationsIn(css, { lines: !file.endsWith(".css") }).map((d) => {
      const place = { ...d, file, byBuild };
      // One value may have a place for each theme.
      const side = (/** @type {[number, number]} */ [a, b]) => ({ ...place, value: d.value.slice(a, b), at: /** @type {[number, number]} */ ([d.at[0] + a, d.at[0] + b]), line: css.slice(0, d.at[0] + a).split("\n").length });
      const sides = sidesOf(d.value);
      return { name: d.name, place, sides: /** @type {Record<string, typeof place>} */ (sides ? { "Colour light": side(sides.Light), "Colour dark": side(sides.Dark) } : {}) };
    });
  });
  /** @type {Write[]} */
  const writes = [];
  /** @type {Left[]} */
  const left = [];
  const done = new Set();
  /** The lines that set a token's CSS variable, and those of them that give it the value it has: the ones a person writes, if there are any. @param {Variable} t */
  const placesOf = (t) => {
    const places = t.css ? set.filter((d) => d.name === t.css).map((d) => d.sides[t.collection] ?? d.place) : [];
    const same = places.filter((d) => alike(d.value, String(t.code)));
    const own = same.filter((d) => !d.byBuild);
    return { places, alike: own.length ? own : same };
  };
  const where = (/** @type {{ file: string, line: number }} */ d) => `${d.file}:${d.line}`;
  /** @type {Map<string, Made>} */
  const made = new Map();
  for (const { key, now: value } of changes) if (isOwn(key)) {
    const it = named(key, value, kit);
    const { places = [], alike: [place = places[0]] = [] } = it.near ? placesOf(it.near) : {};
    const { css, text } = it;
    const id = JSON.stringify([ownName(key), text ?? value]);
    const both = made.get(id);
    if (both) both.keys.push(key);
    else made.set(id, { keys: [key], now: value, ...(css ? { css } : {}), ...(text ? { text } : {}), ...(isBare(text) ? { inside: "hsl()" } : {}), ...(it.near ? { beside: `${it.near.css}${place && !place.byBuild ? ` in ${where(place)}` : ""}` } : {}) });
  }
  for (const { key } of changes) {
    const token = tokens.get(key);
    if (!token || done.has(key)) continue;
    const { places, alike: [place, ...more] } = placesOf(token);
    // One line may give a token its value in both themes, or on several widths of screen.
    const code = String(token.code);
    const its = kit.variables.filter((v) => v.css === token.css && alike(String(v.code), code) && (!place || placesOf(v).alike.includes(place)));
    const mine = its.filter((v) => now.has(v.key));
    const keys = mine.map((v) => v.key);
    for (const k of keys) done.add(k);
    const leave = (/** @type {string} */ why) => void left.push({ keys, why });
    if (!places.length) leave(`no stylesheet in the source sets ${token.css ?? token.name}.`);
    else if (!place) leave(places.length > 1 ? `${listed(places.map(where))} set ${token.css}, and none of them as ${code}.` : `${where(places[0])} has ${token.css}, but as ${places[0].value} and not ${code}.`);
    else if (place.byBuild) {
      const [sets, says, made] = more.length ? ["set", "those files say they aren't", "the files are"] : ["sets", "that file says it isn't", "the file is"];
      leave(`${listed([place, ...more].map(where))} ${sets} ${token.css}, and ${says} to be edited by hand. Change the value in what ${made} made from, or the next build takes it back. Other tokens may take theirs from it there.`);
    }
    else if (more.length) leave(`${token.css} has this value in ${more.length + 1} places, ${listed([place, ...more].map(where))}, and which of them is meant can't be told from here.`);
    else {
      const texts = mine.map((v) => textOf(v, /** @type {Held} */ (now.get(v.key)), tokens, (t) => {
        const [only, other] = placesOf(t).alike;
        return only && !other ? only.value : String(t.code);
      }));
      const why = texts.find((t) => "why" in t);
      const [to] = texts.flatMap((t) => ("to" in t ? [t.to] : []));
      const themes = new Set(its.map((v) => v.collection)).size > 1;
      if (its.length > mine.length) {
        const [is, other] = mine[0].collection === "Colour light" ? ["light", "dark"] : ["dark", "light"];
        leave(themes ? `${where(place)} gives ${token.css} its value in both themes, and only the ${is} one was changed. Ask whether the ${other} one should follow, or keep its own.` : `${where(place)} gives ${token.css} its value on every screen, and it was changed on some only.`);
      } else if (why && "why" in why) leave(why.why || `${where(place)} gives ${token.css} as ${place.value}, which has to be worked out by hand.`);
      else if (texts.some((t) => "to" in t && t.to !== to)) leave(`${where(place)} gives ${token.css} its value ${themes ? "in both themes, and they were changed to different ones. Give the dark theme" : "on every screen, and they were changed to different ones. Give the wider screens"} a value of its own.`);
      else writes.push({ file: place.file, line: place.line, at: place.at, from: place.value, to: /** @type {string} */ (to), keys });
    }
  }
  return { writes, left, made: [...made.values()] };
}

/** A name for the code, from what someone called theirs: plain letters and figures, whatever else was in it. @param {string} name */
const cssName = (name) => {
  const words = name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return words.length ? `--${words.join("-").slice(0, 60).replace(/-$/, "")}` : undefined;
};
/**
 * What a token that someone made could be called in the code, and how its value would be written there: as those of its
 * group are, whose names start most as its does. Where none does, a colour is written as most of the others are: three
 * numbers alone are a colour only where the code puts an hsl() round them.
 * @param {string} key @param {Held} now @param {Pick<Kit, "variables">} kit @returns {{ css?: string, text?: string, near?: Variable }}
 */
function named(key, now, kit) {
  const css = cssName(ownName(key));
  const group = kit.variables.filter((t) => t.css && t.collection === key.split("/")[1] && !/@\d+$/.test(t.key));
  const words = (/** @type {string} */ name) => name.slice(2).split("-");
  const like = (/** @type {Variable} */ t) => (css ? sharedBy(words(String(t.css)), words(css)) : 0);
  const most = Math.max(0, ...group.map(like));
  const near = most ? group.filter((t) => like(t) === most) : [];
  const text = () => {
    if (isTie(now)) return isOwn(now.tie) ? cssName(ownName(now.tie)) : kit.variables.find((t) => t.key === now.tie)?.css;
    const as = (/** @type {Variable[]} */ all) => all.map((t) => inNotation(String(t.code), typeof t.value === "object" && "link" in t.value ? null : t.value, now)).find((t) => t !== undefined);
    if (near.length || !isColour(now)) return as([...near].reverse()) ?? (isColour(now) ? colourAs("#000000", now) : undefined);
    const own = group.filter((t) => colourIn(String(t.code)));
    const [bare, whole] = [own.filter((t) => isBare(String(t.code))), own.filter((t) => !isBare(String(t.code)))];
    return as(bare.length > whole.length ? bare : whole) ?? colourAs("#000000", now);
  };
  const written = text();
  return {
    ...(css && !kit.variables.some((t) => t.css === css) ? { css } : {}),
    ...(written ? { text: isTie(now) ? `var(${written})` : written } : {}),
    ...(near.length ? { near: near[near.length - 1] } : {}),
  };
}

/**
 * What the code should say for a token's new value, or why that can't be told. An empty reason is that its notation can't say it.
 * @param {Variable} token @param {Held} now @param {Map<string, Variable>} tokens @param {(t: Variable) => string} codeOf how the source writes a token's value, which a build may shorten
 * @returns {{ to: string } | { why: string }}
 */
function textOf(token, now, tokens, codeOf) {
  if (isTie(now)) {
    const to = tokens.get(now.tie);
    if (!to?.css) return { why: `it is tied to a token the code doesn't have, ${quoted(now.tie.split("/").slice(2).join("/") || now.tie)}. That one comes first.` };
    if (to.collection !== token.collection) return { why: `it is tied to a token of the ${to.collection === "Colour dark" ? "dark" : "light"} theme, ${to.css}, which is most likely a slip. Ask which was meant.` };
    if (/@\d+$/.test(to.key)) return { why: `it is tied to ${to.css} as that is on wider screens, which a line can't say.` };
    return /^var\([^,]*,/.test(codeOf(token)) ? { why: "" } : { to: `var(${to.css})` };
  }
  /** @param {Variable} t @returns {Variable} */
  const endOf = (t) => {
    const to = typeof t.value === "object" && "link" in t.value ? tokens.get(t.value.link) : undefined;
    return to ? endOf(to) : t;
  };
  // A tie that became a value of its own is written as the token it led to is.
  const end = endOf(token);
  const to = inNotation(codeOf(end), typeof end.value === "object" && "link" in end.value ? null : end.value, now);
  return to === undefined ? { why: "" } : { to };
}

/** A stylesheet with the values that are written in it. @param {string} css @param {readonly Write[]} writes */
export const written = (css, writes) => [...writes].sort((a, b) => b.at[0] - a.at[0]).reduce((text, { at: [from, to], to: value }) => text.slice(0, from) + value + text.slice(to), css);
