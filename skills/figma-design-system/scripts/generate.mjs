// Writes the kit: node generate.mjs <settings.mjs>. The settings say where a project's tokens and examples are, how its
// dark theme is turned on, and what each part is made of; everything else is measured. It writes all of the kit or none.
// With --check it makes the kit and writes nothing: to see whether it can be made, and what Figma won't show.
import { execFileSync, spawnSync } from "node:child_process";
import { accessSync, constants, createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename, dirname, extname, isAbsolute, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { inAddress, openBrowser, sessionOf, themesOf } from "./browser.mjs";
import { FORMAT, allOf, checkKit, lookName, coloursOf } from "./kit-format.mjs";
import { endsOf, readTokens, sameInBoth } from "./read-tokens.mjs";
import { asPartHas, besideTheirs, boxOf, checkMaps, forLook, groundOf, inCode, inWords, layersOf, lend, looksOf, lostIn, setWords, takeStyle } from "./parts.mjs";
import { inHundredths } from "./ties.mjs";
import { askName, wrongFonts } from "./translate.mjs";

/** @typedef {import("./kit-format.mjs").Kit} Kit */
/** @typedef {import("./kit-format.mjs").Layer} Layer */
/** @typedef {import("./kit-format.mjs").Look} Look */
/**
 * A copy to show in Examples, in each theme: a part, in a look, with words of its own.
 * @typedef {{ key: string, name: string, of: string, look?: Look, set?: Record<string, string> }} ExampleMap
 */
/**
 * @typedef {{
 *   project: string, version: string, folder: string, source: string[],
 *   tokens?: () => { variables: import("./kit-format.mjs").Variable[], skipped: import("./kit-format.mjs").Skipped[] },
 *   storybook: string, build?: string, link?: string, dark?: import("./browser.mjs").Dark, fonts?: import("./translate.mjs").Fonts,
 *   ground: Kit["ground"], parts: import("./parts.mjs").PartMap[], examples?: ExampleMap[], out: string,
 * }} Settings `tokens`: only for tokens that aren't CSS variables on the page's root, which are read from there; `folder`: the repository; `source`: the folders in it that the kit describes; `storybook`: a built one's
 *   folder, or its address; `build`: the command that builds it; `link`: its public address, for each part's link; `dark`: left out
 *   where the project has a light theme alone; `fonts`: the ones a person chose, where the code's own come with a computer
 */

/** Room round a part in its picture, so a ring drawn outside it shows. */
const ROOM = 8;

const text = (/** @type {unknown} */ v) => typeof v === "string" && v !== "";
const list = (/** @type {unknown} */ v) => Array.isArray(v) && v.length > 0;
const held = (/** @type {unknown} */ v, /** @type {string[]} */ ...names) => typeof v === "object" && v !== null && names.every((n) => text(/** @type {Record<string, unknown>} */ (v)[n]));
/** What each setting has to be, and whether it is. Those with `may` can be left out. @type {Record<string, { be: string, is: (v: unknown) => boolean, may?: true }>} */
const SETTINGS = {
  project: { be: "the project's name", is: text },
  version: { be: 'the kit\'s version, such as "0.3.0"', is: text },
  folder: { be: "the path of the repository", is: text },
  source: { be: 'a list of the folders the kit describes, such as ["src"]', is: (v) => Array.isArray(v) && list(v) && v.every(text) },
  tokens: { be: "a function that gives { variables, skipped }", is: (v) => typeof v === "function", may: true },
  storybook: { be: "a built Storybook's folder, or its address", is: text },
  build: { be: "the command that builds the Storybook", is: text, may: true },
  link: { be: "the Storybook's public address", is: text, may: true },
  dark: {
    be: 'what turns the dark theme on: { attribute: "data-mode", on: "night" }, { class: "dark" }, or "computer" when only the computer\'s own setting does',
    is: (v) => v === "computer" || held(v, "class") || held(v, "attribute", "on"),
    may: true,
  },
  fonts: { be: 'a font for each kind, such as { "sans-serif": "Inter" }', is: () => true, may: true },
  ground: {
    be: 'two colour tokens by their CSS names, such as { paper: "page", ink: "copy" }, and with dark: { paper: "night", ink: "snow" } in it where the dark theme takes others',
    is: (v) => held(v, "paper", "ink") && (!Object.hasOwn(/** @type {object} */ (v), "dark") || held(/** @type {{ dark: unknown }} */ (v).dark, "paper", "ink")),
  },
  parts: { be: "a list with a map for each part", is: list },
  examples: { be: "a list of copies to show", is: Array.isArray, may: true },
  out: { be: "the path of a folder of the kit's own", is: text },
};

/** What is wrong with the settings: none when they can be used. @param {Settings} settings @returns {string[]} */
function wrongSettings(settings) {
  if (typeof settings !== "object" || !settings) return ["The settings file exports nothing by default. Write: export default { … }"];
  const given = /** @type {Record<string, unknown>} */ (settings);
  const missing = Object.keys(SETTINGS).filter((n) => !SETTINGS[n].may && given[n] === undefined);
  return [
    ...(missing.length ? [`The settings have no ${inWords(missing, "or")}.`] : []),
    ...Object.keys(given).filter((n) => !SETTINGS[n]).map((n) => `"${n}" isn't one of the settings: they are ${inWords(Object.keys(SETTINGS), "and")}.`),
    ...Object.entries(SETTINGS).filter(([n, { is }]) => given[n] !== undefined && !is(given[n])).map(([n, { be }]) => `"${n}" in the settings has to be ${be}.`),
    ...(Object.hasOwn(Object(given.ground), "dark") && !given.dark ? ['"ground" in the settings has "dark" in it, and there is no "dark" beside it that says what turns the dark theme on. Give both, or neither.'] : []),
    ...(list(given.parts) ? checkMaps(settings.parts, themesOf(settings.dark)) : []),
    ...(list(given.parts) && list(given.examples) ? settings.examples ?? [] : []).filter(({ of }) => !settings.parts.some(({ key }) => key === of)).map(({ name, of }) => `The example ${name} is a copy of ${of}, which has no map. Take it out of "examples" as well, or name another part.`),
    ...wrongFonts(settings.fonts),
  ];
}

/** Whether a part takes another colour token in the dark than in the light. @param {Kit["components"][number]} c */
function differs(c) {
  /** @param {Layer} l @returns {(string | undefined)[]} */
  const ties = (l) => [...coloursOf(l).map((v) => v.tie?.replace(/^Colour \w+\//, "")), ...(l.layers ?? []).flatMap(ties)];
  const [light, dark] = ["Light", "Dark"].map((theme) => c.variants.filter((v) => v.look.Theme === theme).flatMap((v) => ties(v.tree)));
  return dark.some((tie, i) => tie && light[i] && tie !== light[i]);
}

/** Problems with the parts, said together. One that stops several is said of the first, with the others' names. @param {{ part: string, says: string, why: string }[]} found */
function together(found) {
  /** @type {Map<string, { says: string, others: string[] }>} */
  const once = new Map();
  for (const { part, says, why } of found) {
    const known = once.get(why);
    if (known) known.others.push(part);
    else once.set(why, { says, others: [] });
  }
  return [...once.values()].map(({ says, others }) => (others.length ? `${says}\nThe same stops ${inWords(others, "and")}.` : says)).join("\n");
}

/**
 * Makes the kit. What stops it is said all at once, as far as it can be told: each part's first problem.
 * @param {Settings} settings
 * @param {{ check?: boolean, only?: readonly string[], tell?: (line: string) => void }} [how] `check`: to see whether it can be made, so what it only waits for doesn't stop it; `only`: the keys of the parts to look at by themselves, which is no kit yet; `tell`: told what it is at, since it takes a while
 * @returns {Promise<{ kit: Kit, pictures: Map<string, Buffer>, waits: string[] }>} `waits`: what has to be done before the kit can be made: a commit, a font
 */
export async function generate(settings, { check = false, only = [], tell = () => {} } = {}) {
  const wrong = wrongSettings(settings);
  if (wrong.length) throw new Error(wrong.join("\n"));
  const unknown = only.filter((key) => !settings.parts.some((p) => p.key === key));
  if (unknown.length) throw new Error(`There is no part ${inWords(unknown, "or")}. There ${settings.parts.length > 1 ? "are" : "is"} ${inWords(settings.parts.map((p) => p.key), "and")}.`);
  const parts = only.length ? settings.parts.filter((p) => only.includes(p.key)) : settings.parts;
  const { commit, files, waits, problems } = sourceOf(settings);
  if (!check) problems.push(...waits);
  try {
    roomFor(settings.out);
  } catch (e) {
    problems.unshift(/** @type {Error} */ (e).message);
  }
  const site = await examplesAt({ ...settings, parts }, files).catch((e) => void problems.push(e.message));
  if (!site || problems.length) {
    site?.close();
    throw new Error(problems.join("\n"));
  }
  // Each look is measured by itself, several at a time. What they share is put together after that, in their order.
  const looks = parts.flatMap((map) => looksOf(map).map((look) => ({ map, look })));
  tell(`Measuring ${counted(parts.length, "part")} in ${counted(looks.length, "look")} in a browser.`);
  /** @type {Map<string, import("./kit-format.mjs").TextStyle>} */
  const styles = new Map();
  /** @type {Map<string, Buffer>} */
  const pictures = new Map();
  /** @type {Kit["components"]} */
  const components = [];
  /** @type {import("./parts.mjs").Copy[]} */
  const copies = [];
  /** What each part shows in its own example, by its key and its look. @type {Map<string, import("./parts.mjs").Shown[]>} */
  const shows = new Map();
  const browser = await openBrowser({ from: settings.folder, fonts: settings.fonts }).catch((e) => {
    site.close();
    throw e;
  });
  /** @type {{ variables: import("./kit-format.mjs").Variable[], skipped: import("./kit-format.mjs").Skipped[] }} */
  let tokens;
  try {
    const first = parts.map((map) => ({ map, look: looksOf(map)[0] }));
    /** The examples that show nothing: each part says so itself, by its name. @type {Error[]} */
    const lost = [];
    const own = await settings.tokens?.();
    if (own && ![own.variables, own.skipped].every(Array.isArray)) throw new Error('"tokens" in the settings has to give { variables, skipped }, each a list.');
    tokens = own ?? (await readTokens(browser, first.map(({ map, look }) => ({ url: site.example(forLook(map.story, look), forLook(map.args, look)), root: forLook(map.root, look) })), settings.dark, lost));
    const { variables } = tokens;
    const ground = [settings.ground.paper, settings.ground.ink].flatMap((name) => variables.find((v) => v.key === `Colour light/${name}`)?.css ?? []);
    /** @type {{ part: string, says: string, why: string }[]} */
    const found = [];
    /** The fonts a person chose that this computer doesn't have. @type {Set<string>} */
    const lacking = new Set();
    /** The parts a theme on the page's root doesn't reach, and what stands between. @type {{ name: string, by: string }[]} */
    const unreached = [];
    /** Parts with a look that can't be measured: those after it needn't be. @type {Set<import("./parts.mjs").PartMap>} */
    const stopped = new Set();
    let [done, told] = [0, Date.now()];
    const came = await browser.each(looks, async (one, show) => {
      if (stopped.has(one.map)) throw new Error("A look before it stops this part.");
      return measured(show, site, settings, one, variables, ground).catch((e) => {
        stopped.add(one.map);
        throw e;
      }).finally(() => {
        done += 1;
        if (Date.now() - told < 30_000) return;
        told = Date.now();
        tell(`${done} of the ${looks.length} are done.`);
      });
    });
    for (const map of parts) {
      /** @type {import("./kit-format.mjs").Variant[]} */
      const variants = [];
      /** @type {Record<string, Awaited<ReturnType<typeof groundOf>>>} */
      const stands = {};
      const story = forLook(map.story, looksOf(map)[0]);
      components.push({ key: map.key, name: map.name, level: map.level, about: map.about, story: settings.link ? `${settings.link}?path=/story/${story}` : story, props: map.props, variants });
      for (const [n, { map: its, look }] of looks.entries()) {
        if (its !== map) continue;
        const one = came[n];
        try {
          if ("error" in one) throw one.error;
          const { box, tree } = one.made;
          stands[look.Theme] ??= one.made.stands;
          for (const [key, style] of one.made.styles) takeStyle(styles, style, allOf(tree).find((l) => l.style === key)?.name ?? map.name);
          copies.push(...one.made.copies);
          shows.set(`${map.key}/${lookName(look)}`, one.made.shows);
          for (const font of one.made.lacking) lacking.add(font);
          const called = [map.key, ...Object.values(look)].join("-").toLowerCase().replace(/[^\w-]+/g, "-");
          // Two looks named in letters a file's name leaves out would share one.
          let picture = `pictures/${called}.png`;
          for (let n = 2; pictures.has(picture); n++) picture = `pictures/${called}-${n}.png`;
          pictures.set(picture, one.made.picture);
          variants.push({ look, size: { width: box.width, height: box.height }, texts: 0, picture, tree });
        } catch (e) {
          const { message, cause } = /** @type {Error} */ (e);
          found.push({ part: map.name, says: `${map.name}, ${lookName(look)}: ${message}`, why: cause instanceof Error ? cause.message : message });
          break;
        }
      }
      const lent = lend(map, looks.flatMap(({ map: its, look }, n) => (its === map && "made" in came[n] ? [{ look, layers: came[n].made.layers }] : [])));
      if (lent.length && !stopped.has(map)) found.push({ part: map.name, says: `${map.name}: ${lent[0]}`, why: lent[0] });
      const { Light: light, Dark: night } = stands;
      if (light && night?.by && light.root !== night.root && light.here === night.here) unreached.push({ name: map.name, by: night.by });
    }
    // Some parts may stand on a box that is dark on purpose; when no part is reached, the theme is put in the wrong place.
    if (unreached.length && unreached.length === parts.length) {
      const says = `The dark theme on the page's root reaches no part: ${unreached[0].by} for what is in it. Have your Storybook put the theme on the page's root.`;
      found.unshift({ part: "", says, why: says });
    }
    // The tokens may be the same in both and the parts still differ, each taking another in the dark, as with Tailwind's "dark:".
    const same = settings.dark && (variables.length || !lost.length) ? sameInBoth(variables, settings.dark, tokens.skipped) : undefined;
    if (same && !components.some(differs)) found.unshift({ part: "", says: same, why: same });
    else if (settings.dark && !settings.ground.dark) {
      const { paper, ink } = settings.ground;
      const [day, night] = ["light", "dark"].map((theme) => endsOf(variables)(`Colour ${theme}/${paper}`));
      const says = `${paper} is the same colour in both themes, so the dark looks would stand on the light ones' paper. Name the dark theme's own in the settings, or the same two again if it has none: ground: { paper: "${paper}", ink: "${ink}", dark: { paper: "…", ink: "…" } }.`;
      if (day && day === night) found.push({ part: "", says, why: says });
    }
    // Figma knows a font by its maker's name, not by one a package made up for it.
    const asked = new Set([...styles.values()].map((s) => askName(String(s.fields.fontFamily.value), settings.fonts)));
    for (const says of asked) if (says) found.push({ part: "", says, why: says });
    const install = [...lacking].map((font) => `${font}, the font chosen for Figma, isn't on this computer. Install it and run this again, or choose another in "fonts": without it, every size would be another font's.`);
    if (check) waits.push(...install);
    else found.push(...install.map((why) => ({ part: "", says: why, why })));
    const fine = found.every((f) => f.part) ? parts.flatMap(({ name }) => (found.some((f) => f.part === name) ? [] : [name])) : [];
    if (found.length) throw new Error([together(found), ...(fine.length ? [`Nothing stops ${inWords(fine, "and")}.`] : [])].join("\n"));
    if (lost.length) throw lost[0];
    const others = await copiedIn(copies, settings.parts.filter((p) => !parts.includes(p)), shows, (some) => browser.each(some, (one, show) => measured(show, site, settings, one, variables, ground)));
    besideTheirs(copies, [...components, ...others.values()], shows, new Set(others.keys()));
  } finally {
    await browser.close();
    site.close();
  }

  const called = (/** @type {unknown} */ name) => /** @type {Record<string, string>} */ (settings.fonts ?? {})[String(name)] ?? name;
  for (const s of styles.values()) s.fields.fontFamily.value = /** @type {string} */ (called(s.fields.fontFamily.value));
  for (const v of tokens.variables) if (v.type === "STRING" && typeof v.value === "string") v.value = /** @type {string} */ (called(v.value));
  const used = new Set([...styles.values()].map((s) => s.fields.fontFamily.value).concat(tokens.variables.map((v) => (v.type === "STRING" ? String(v.value) : ""))));
  /** @type {Kit} */
  const kit = {
    format: FORMAT,
    project: settings.project,
    version: settings.version,
    commit,
    themes: themesOf(settings.dark),
    ground: settings.ground,
    chosenFonts: [...new Set(Object.values(settings.fonts ?? {}))].filter((f) => used.has(f)),
    ...tokens,
    textStyles: [...styles.values()].sort((a, b) => (a.name < b.name ? -1 : 1)),
    components,
    examples: (settings.examples ?? []).flatMap((e) =>
      themesOf(settings.dark).map((theme) => ({
        key: `example/${e.key}/${theme.toLowerCase()}`,
        name: e.name,
        theme,
        tree: { name: e.name, kind: /** @type {const} */ ("copy"), fields: {}, of: e.of, look: asPartHas({ Theme: theme, ...e.look }, settings.parts.find((p) => p.key === e.of)), ...(e.set ? { set: e.set } : {}) },
      })),
    ),
  };
  inHundredths(kit);
  if (only.length) return { kit, pictures, waits: [] };
  const cannot = checkKit(kit, settings.project);
  if (cannot.length) throw new Error(`The kit can't be drawn:\n${cannot.join("\n")}`);

  // How many pieces of text a part holds, its copies' too: each can be a hair wider in Figma than in a browser.
  /** @param {Layer} l @param {Layer["slots"]} [filled] what a copy of it holds in its slots @returns {number} */
  const texts = (l, filled = {}) => (l.kind === "text" ? 1 : 0) + (l.of ? texts(copied(l), l.slots) : (filled[l.prop ?? ""] ?? l.layers ?? []).reduce((n, c) => n + texts(c, filled), 0));
  const copied = (/** @type {Layer} */ l) => /** @type {Kit["components"][number]} */ (components.find((c) => c.key === l.of)).variants[0].tree;
  for (const c of components) for (const v of c.variants) v.texts = texts(v.tree);
  return { kit, pictures, waits };
}

/**
 * A look, measured by itself: what the kit says of it, and what it has of what all looks share.
 * @param {import("./browser.mjs").Show} show @param {{ example: (story: string, args?: import("./parts.mjs").Args) => string }} site @param {Settings} settings
 * @param {{ map: import("./parts.mjs").PartMap, look: Look }} one @param {readonly import("./kit-format.mjs").Variable[]} variables
 * @param {string[]} ground the names of the colours that say which theme a page is in
 */
async function measured(show, site, settings, { map, look }, variables, ground) {
  const root = forLook(map.root, look);
  const states = Object.values(look).flatMap((v) => map.states?.[v] ?? []);
  const args = forLook(map.args, look);
  const page = await show(site.example(forLook(map.story, look), args), {
    root,
    args,
    dark: settings.dark,
    theme: /** @type {"Light" | "Dark"} */ (look.Theme),
    ...(typeof map.tree.wide === "number" ? { width: map.tree.wide } : {}),
    force: states.length ? [{ selector: root, states }] : [],
  });
  const stands = await groundOf(page, ground);
  const { lost, absent } = await lostIn(page, root, map.tree);
  const some = Object.entries(map.looks).some(([p, values]) => p !== "Theme" && values.length > 1);
  if (lost.length) throw new Error(`${lost.join(" ")} Check "at" in its map${some ? ", or say there that only some looks have it: sometimes: true" : ""}.`);
  await setWords(page, root, map, absent);
  const box = await boxOf(page, root);
  /** @type {Map<string, import("./kit-format.mjs").TextStyle>} */
  const styles = new Map();
  /** @type {import("./parts.mjs").Copy[]} */
  const copies = [];
  /** The fonts a person chose that this computer doesn't have. @type {Set<string>} */
  const lacking = new Set();
  const lacks = (/** @type {string} */ font) => Object.values(settings.fonts ?? {}).includes(font) && Boolean(lacking.add(font));
  /** @type {import("./parts.mjs").Drawn[]} */
  const layers = [];
  /** @type {import("./parts.mjs").Shown[]} */
  const all = [];
  const tree = await layersOf({ page, map, look, variables, styles, parts: settings.parts, lacks, copies, absent, layers, shows: (its) => void all.push(...its) });
  return { stands, box, tree, layers, styles, copies, shows: all, lacking, picture: await pictureOf(page, box, root) };
}

/**
 * The parts that some looked at alone hold copies of, each in the looks those are in: what a copy shows is compared with that.
 * @param {readonly import("./parts.mjs").Copy[]} copies @param {readonly import("./parts.mjs").PartMap[]} parts the ones that weren't asked for
 * @param {Map<string, import("./parts.mjs").Shown[]>} shows what each part shows in its own example; theirs is added
 * @param {(looks: { map: import("./parts.mjs").PartMap, look: Look }[]) => Promise<({ made: Awaited<ReturnType<typeof measured>> } | { error: Error })[]>} measure
 */
async function copiedIn(copies, parts, shows, measure) {
  /** @type {Map<string, { map: import("./parts.mjs").PartMap, look: Look }>} */
  const looks = new Map();
  for (const { made: { of, look } } of copies) {
    const map = parts.find((p) => p.key === of);
    if (map && look) looks.set(`${of}/${lookName(look)}`, { map, look });
  }
  /** @type {Map<string, Kit["components"][number]>} */
  const components = new Map();
  const came = looks.size ? await measure([...looks.values()]) : [];
  for (const [n, [called, { map: { key, name, level, about, props }, look }]] of [...looks].entries()) {
    const one = came[n];
    // What is wrong with it is said when it is looked at itself.
    if (!("made" in one)) continue;
    const { box: { width, height }, tree } = one.made;
    const part = components.get(key) ?? { key, name, level, about, story: "", props, variants: [] };
    part.variants.push({ look, size: { width, height }, texts: 0, picture: "", tree });
    components.set(key, part);
    shows.set(called, one.made.shows);
  }
  return components;
}

const counted = (/** @type {number} */ n, /** @type {string} */ one) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** Which looks something is said of, by what they have in common: nothing when it is all of a part's. @param {Look[]} some @param {Look[]} all */
function inWhich(some, all) {
  if (some.length === all.length) return "";
  const valuesOf = (/** @type {Look[]} */ looks, /** @type {string} */ p) => [...new Set(looks.map((l) => l[p]))];
  const only = Object.keys(all[0]).map((p) => ({ p, has: valuesOf(some, p) })).filter(({ p, has }) => has.length < valuesOf(all, p).length);
  const isAll = all.filter((l) => only.every(({ p, has }) => has.includes(l[p]))).length === some.length;
  return ` (${isAll ? only.map(({ p, has }) => `${p}=${has.join(" or ")}`).join(", ") : `${some.length} of its ${all.length} looks`})`;
}

/**
 * The looks of a part that are the same in every value: either is as likely to be one that was never set up. One that has
 * something that isn't drawn was, and its note says so.
 * @param {Kit["components"][number]} part @param {string[]} onPurpose those that are, as a map writes them @returns {string[]}
 */
function alikeIn({ name, variants }, onPurpose) {
  const themes = [...new Set(variants.map((v) => v.look.Theme))];
  /** Those that are alike, by all of their names, with the themes they are so in. @type {Map<string, { looks: Look[], where: string[] }>} */
  const found = new Map();
  for (const theme of themes) {
    /** @type {Map<string, Look[]>} */
    const drawn = new Map();
    for (const { look: { Theme, ...look }, size, tree } of variants) {
      if (Theme !== theme || onPurpose.includes(inCode(look))) continue;
      const all = JSON.stringify([size, tree]);
      drawn.set(all, [...(drawn.get(all) ?? []), look]);
    }
    for (const looks of drawn.values()) {
      const said = looks.map(lookName);
      const as = `${said.slice(0, -1).join(", ")} and ${said.at(-1)}`;
      if (looks.length > 1) found.set(as, { looks, where: [...(found.get(as)?.where ?? []), theme] });
    }
  }
  return ["", ...themes].flatMap((theme) => {
    const here = [...found].filter(([, { where }]) => (where.length === themes.length ? theme === "" : where.includes(theme)));
    if (!here.length) return [];
    return [`${name}: ${here.map(([as]) => as).join("; ")} came out the same${theme && ` in ${theme.toLowerCase()}`}. If they shouldn't, look at its "story", "args" and "states": a state that a script marks with an attribute is named there as its CSS has it, such as "[data-hovered]". If they should, add this to its map: same: [${here.flatMap(([, { looks }]) => looks.slice(1).map(inCode)).join(", ")}].`];
  });
}
/** As many tokens that are alike as are each said by themselves. */
const ALIKE = 4;
/**
 * The tokens that aren't variables, and why. A system can have hundreds that are alike, such as its text styles, each in one
 * value: of those the first few are said, and how many there are.
 * @param {Kit["skipped"]} skipped
 */
function leftOutOf(skipped) {
  /** What is left of a reason without its names, numbers, colours and words, and with only the start of a list. @param {string} reason */
  const kind = (reason) => reason.replace(/"[^"]*"/g, '"').replace(/--[\w-]+/g, "--").replace(/#[\da-f]{3,8}\b/gi, "#").replace(/-?[\d.]+/g, "0").replace(/(can't work out [^,(]*).*/, "$1");
  /** @type {Map<string, string[]>} */
  const kinds = new Map();
  for (const { css, from, reason } of skipped) {
    const line = `${css ?? from} isn't a variable: ${reason.replace(/(can't work out .{80}).{2,}/, "$1…")}`;
    kinds.set(kind(reason), [...(kinds.get(kind(reason)) ?? []), line]);
  }
  return [...kinds.values()].flatMap((all) => (all.length > ALIKE ? [...all.slice(0, ALIKE - 1), `${all.length - ALIKE + 1} more like these aren't variables. The kit has each, with its reason, under "skipped".`] : all));
}

/**
 * What there is to say about a kit: its size, the fonts a person chose, the tokens that aren't variables, and what couldn't
 * be drawn in any of its layers. What several looks share is said once.
 * @param {Kit} kit @param {readonly Pick<import("./parts.mjs").PartMap, "key" | "same">[]} [maps] its parts', which can say that looks are the same on purpose
 * @returns {string[]}
 */
export function reportOf({ variables, skipped, components, commit, themes, chosenFonts }, maps = []) {
  /** @type {string[]} */
  const notes = [];
  for (const c of components) {
    /** What is said of a layer, with the looks it is said of. @type {Map<string, { where: string, note: string, looks: Set<Look> }>} */
    const said = new Map();
    const walk = (/** @type {Layer} */ l, /** @type {string} */ where, /** @type {Look} */ look) => {
      if (l.note) {
        const known = said.get(`${where}: ${l.note}`) ?? { where, note: l.note, looks: new Set() };
        said.set(`${where}: ${l.note}`, known);
        known.looks.add(look);
      }
      for (const inner of [...(l.layers ?? []), ...Object.values(l.slots ?? {}).flat()]) walk(inner, `${c.name}, ${inner.name}`, look);
    };
    for (const v of c.variants) walk(v.tree, c.name, v.look);
    for (const { where, note, looks } of said.values()) notes.push(`${where}${inWhich([...looks], c.variants.map((v) => v.look))}: ${note}`);
  }
  const same = components.flatMap((c) => alikeIn(c, (maps.find((m) => m.key === c.key)?.same ?? []).map(inCode)));
  return [
    `${counted(variables.length, "variable")}, ${counted(components.length, "part")} in ${counted(components.reduce((n, c) => n + c.variants.length, 0), "look")}${themes.length > 1 ? "" : ", in light only"}${commit ? `, from ${commit}` : ""}.`,
    ...(chosenFonts.length ? [`Drawn in ${chosenFonts.join(" and ")}, chosen in place of fonts that come with a computer.`] : []),
    ...leftOutOf(skipped),
    ...notes,
    ...same,
  ];
}

/**
 * A part's picture, with room round it and nothing else of the page in it. What stands against the page's edge, or beyond the
 * window, is brought in first: a browser takes no picture of what is over the edge.
 * @param {import("playwright").Page} page @param {{ x: number, y: number, width: number, height: number }} box @param {string} root @returns {Promise<Buffer>}
 */
export const pictureOf = (page, box, root) => taken(page, box, root).catch((e) => {
  throw new Error(`The browser took no picture of it: ${stripVTControlCharacters(e.message).split("\n")[0]}`, { cause: e });
});
/** @param {import("playwright").Page} page @param {{ x: number, y: number, width: number, height: number }} box @param {string} root @returns {Promise<Buffer>} */
async function taken(page, box, root) {
  const clip = { x: box.x - ROOM, y: box.y - ROOM, width: box.width + 2 * ROOM, height: box.height + 2 * ROOM };
  const seen = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  const whole = clip.x >= 0 && clip.y >= 0 && clip.x + clip.width <= seen.width && clip.y + clip.height <= seen.height;
  const by = { x: Math.max(0, -clip.x), y: Math.max(0, -clip.y) };
  const asItWas = await page.locator(root).first().evaluateHandle((part, { by, whole, right, bottom }) => {
    /** @type {(() => void)[]} */
    const back = [];
    const wear = (/** @type {Element} */ e, /** @type {Record<string, string>} */ styles) => {
      const was = e.getAttribute("style");
      back.push(() => (was === null ? e.toggleAttribute("style", false) : e.setAttribute("style", was)));
      for (const [p, v] of Object.entries(styles)) /** @type {HTMLElement} */ (e).style.setProperty(p, v, "important");
    };
    for (let e = part; e.parentElement; e = e.parentElement) for (const beside of e.parentElement.children) if (beside !== e) wear(beside, { opacity: "0", transition: "none" });
    if (!whole) {
      wear(document.documentElement, { transform: `translate(${by.x}px, ${by.y}px)` });
      // A page ends where its boxes do, not where a ring round the last one does: a speck past it makes room.
      const speck = document.createElement("i");
      speck.style.cssText = `all:initial;position:absolute;left:${right}px;top:${bottom}px;width:1px;height:1px`;
      document.documentElement.append(speck);
      back.push(() => speck.remove());
    }
    return () => back.forEach((put) => put());
  }, { by, whole, right: clip.x + clip.width, bottom: clip.y + clip.height });
  try {
    if (whole) return await page.screenshot({ clip, scale: "device" });
    const { data } = await sessionOf(page).send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { ...clip, x: clip.x + by.x, y: clip.y + by.y, scale: 1 } });
    return Buffer.from(data, "base64");
  } finally {
    await asItWas.evaluate((put) => put());
  }
}

/** A look without its size, to tell whether anything else of it is another. @param {string} part @param {import("./kit-format.mjs").Variant} look */
const butForSize = (part, look) => JSON.stringify([part, { ...look, size: null }]);

/** The pictures a kit in this folder names, and the size of each of its looks, or nothing when what is there isn't a kit. @param {string} out */
function lastKit(out) {
  try {
    /** @type {Kit} */
    const old = JSON.parse(readFileSync(join(out, "kit.json"), "utf8"));
    if (typeof old.format !== "number") return;
    return {
      pictures: old.components.flatMap((c) => c.variants.map((v) => v.picture)).filter((p) => /^pictures\/[^/\\]+\.png$/.test(p)),
      sizes: new Map(old.components.flatMap((c) => c.variants.map((v) => /** @type {const} */ ([butForSize(c.key, v), v.size])))),
    };
  } catch {
    // No kit.json, or not one of these.
  }
}

/** Whether a file is a kit that lost some of itself, as in a merge, and not something else by that name. @param {string} file */
function isTorn(file) {
  if (!existsSync(file)) return false;
  try {
    return "format" in Object(JSON.parse(readFileSync(file, "utf8")));
  } catch {
    return true;
  }
}

/** Stops when a folder holds other work: only one that is empty, or has a kit in it, takes the next. @param {string} out */
export function roomFor(out) {
  let there = resolve(out);
  while (!existsSync(there)) there = dirname(there);
  try {
    accessSync(there, constants.W_OK);
  } catch {
    throw new Error(`The kit can't be written in ${out}: ${there} takes no files from you. Name another folder as "out" in the settings. Nothing was written.`);
  }
  if (!existsSync(out) || lastKit(out)) return;
  if (isTorn(join(out, "kit.json"))) throw new Error(`${join(out, "kit.json")} is damaged: a merge or a hand can leave it like that. Take it back from git, or delete it, and make the kit again. Nothing was written.`);
  const others = readdirSync(out).filter((f) => !/^(\.DS_Store|Thumbs\.db|desktop\.ini)$/.test(f));
  if (others.length) throw new Error(`${out} holds other files (${others.slice(0, 3).join(", ")}${others.length > 3 ? " and more" : ""}). Name a folder of the kit's own as "out" in the settings. Nothing was written.`);
}

/**
 * Two kinds of computer set the same letters a little wider or narrower, by less than a pixel in all. A look that is as it
 * was in all else keeps its size, so that a kit made again on another one says only what changed in the code.
 * @param {Kit} kit @param {ReturnType<typeof lastKit>} last @returns {Kit}
 */
const asItWas = (kit, last) => ({
  ...kit,
  components: kit.components.map((c) => ({
    ...c,
    variants: c.variants.map((v) => {
      const was = last?.sizes.get(butForSize(c.key, v));
      return was && Math.abs(v.size.width - was.width) < 1 && Math.abs(v.size.height - was.height) < 1 ? { ...v, size: was } : v;
    }),
  })),
});

/** Writes the kit and its pictures in place of the last. Only what the last kit named is taken away. @param {string} out @param {{ kit: Kit, pictures: Map<string, Buffer> }} made */
export function write(out, { kit, pictures }) {
  roomFor(out);
  const last = lastKit(out);
  mkdirSync(join(out, "pictures"), { recursive: true });
  // Beside its place first, so that a kit cut short leaves the last one whole.
  const fresh = mkdtempSync(join(dirname(out), ".kit-"));
  try {
    mkdirSync(join(fresh, "pictures"));
    for (const [name, picture] of pictures) writeFileSync(join(fresh, name), picture);
    writeFileSync(join(fresh, "kit.json"), `${JSON.stringify(asItWas(kit, last), null, 1)}\n`);
    for (const name of [...pictures.keys(), "kit.json"]) renameSync(join(fresh, name), join(out, name));
  } finally {
    rmSync(fresh, { recursive: true, force: true });
  }
  for (const name of last?.pictures ?? []) if (!pictures.has(name)) rmSync(join(out, name), { force: true });
}

/**
 * The commit the kit describes, the last to touch its source, and the files it is made of: those git keeps or would keep, so
 * none that a build writes. `waits` is what has to be done before there is such a commit; `changed` is what git says of the
 * files that aren't in one; `problems` are the settings'.
 * @param {Settings} settings @returns {{ commit: string, files: string[], waits: string[], problems: string[], changed: string }}
 */
export function sourceOf({ folder, source, out }) {
  if (!existsSync(folder)) return { commit: "", files: [], changed: "", waits: [], problems: [`"folder" in the settings is ${folder}, and there is no such folder.`] };
  const git = (/** @type {string[]} */ ...args) => execFileSync("git", args, { cwd: folder, encoding: "utf8", stdio: "pipe", maxBuffer: Infinity });
  const there = source.filter((name) => existsSync(resolve(folder, name)));
  // The kit itself is no code, where a source takes its folder in. Beside such a path git finds nothing in "src/".
  const kit = relative(folder, resolve(out));
  // Nor is what a computer puts in a folder by itself.
  const but = [...(kit && !kit.startsWith("..") && !isAbsolute(kit) ? [`:(exclude)${kit}`] : []), ...[".DS_Store", "Thumbs.db", "desktop.ini"].map((name) => `:(exclude,glob)**/${name}`)];
  const problems = source.filter((name) => !there.includes(name)).map((name) => `"source" in the settings names ${name}, and there is nothing by that name in ${folder}.`);
  try {
    const files = there.flatMap((name) => {
      const kept = git("ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", name.replace(/(?<=.)\/+$/, ""), ...but).split("\0").filter(Boolean);
      if (!kept.length) problems.push(`"source" in the settings names ${name}, and git keeps nothing in it, so no commit would hold it. Name the folder the code is written in.`);
      return kept;
    });
    const changed = there.length ? git("--no-optional-locks", "status", "--porcelain", "--", ...there, ...but).trimEnd() : "";
    if (changed) return { commit: "", files, problems, changed, waits: [`The code has changes that aren't in a commit, so the kit couldn't say which code it describes:\n${changed}`] };
    return { commit: there.length ? git("log", "-1", "--format=%h", "--abbrev=10", "--", ...there, ...but).trim() : "", files, changed, waits: [], problems };
  } catch (e) {
    const { stderr, message } = /** @type {Error & { stderr?: string }} */ (e);
    const says = (stderr || message).trim().split("\n").at(-1)?.replace(/^fatal: /, "");
    return { commit: "", files: [], problems, changed: "", waits: [`The kit names the commit it describes, and git can't say which that is: ${says}`] };
  }
}

/**
 * Where the examples are: a server for a built Storybook's folder, or its address. Every story asked for is there.
 * @param {Settings} settings @param {string[]} files the code they show
 */
async function examplesAt({ storybook, build = "npm run build", parts, folder }, files) {
  const remote = /^https?:/.test(storybook);
  if (/^[\w.-]+:\d+(\/|$)/.test(storybook)) throw new Error(`"storybook" in the settings is ${storybook}. If that is its address, write http://${storybook}`);
  /** @type {{ entries: Record<string, unknown> }} */
  let index;
  let base = storybook.replace(/\/?$/, "/");
  let close = () => {};
  if (remote) {
    const answer = await fetch(`${base}index.json`).catch((cause) => {
      const why = cause.cause?.message?.trim();
      throw new Error(`No Storybook is running at ${base}${why ? `, or it can't be reached (${why})` : ""}. Start it, then make the kit again.`, { cause });
    });
    if (answer.status >= 500) throw new Error(`The Storybook at ${base} can't list its stories: ${(await answer.text()).trim().slice(0, 500)}`);
    index = await answer.json().catch(() => ({}));
    if (!answer.ok || !index.entries) throw new Error(`What answers at ${base} isn't a Storybook: it has no index.json with stories in it. Check "storybook" in the settings.`);
  } else {
    const file = join(storybook, "index.json");
    if (!existsSync(file)) throw new Error(`The Storybook isn't built: there is no ${file}. Run: ${build}`);
    const built = statSync(file).mtimeMs;
    const since = files.find((f) => (statSync(join(folder, f), { throwIfNoEntry: false })?.mtimeMs ?? 0) > built);
    if (since) throw new Error(`The Storybook is older than the code: ${since} changed after it was built. Run: ${build}`);
    index = JSON.parse(readFileSync(file, "utf8"));
    ({ base, close } = await serve(storybook));
  }
  const missing = parts.flatMap((p) => [...new Set(looksOf(p).map((l) => forLook(p.story, l)))].filter((s) => !index.entries[s]).map((s) => `${p.name}'s story, ${s}, isn't in the Storybook.`));
  if (missing.length) {
    close();
    throw new Error(`${missing.join("\n")}\nIf it was renamed, change its part map; if it is new, ${remote ? `check that the Storybook at ${base} is running from the code you have now` : `run: ${build}`}`);
  }
  return { example: (/** @type {string} */ story, /** @type {import("./parts.mjs").Args} */ args = {}) => `${base}iframe.html?viewMode=story&id=${story}${inAddress(args)}`, close };
}

/** A browser runs no script, and shows no svg, that is sent as anything else. @type {Record<string, string>} */
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf",
};

/** Serves a folder on this computer only, for as long as the kit takes. @param {string} folder @returns {Promise<{ base: string, close: () => void }>} */
function serve(folder) {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname));
    const file = join(folder, path);
    if (path.includes("..") || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404).end();
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(response);
  });
  return new Promise((done) =>
    server.listen(0, "127.0.0.1", () => {
      const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
      done({ base: `http://127.0.0.1:${port}/`, close: () => (server.closeAllConnections(), void server.close()) });
    }),
  );
}

/** The settings a person wrote. @param {string} file @returns {Promise<Settings>} */
export async function settingsFrom(file) {
  /** @type {{ default: Settings }} */
  const { default: settings } = await import(pathToFileURL(resolve(file)).href).catch((e) => {
    // Which line goes wrong is in the stack, above Node's own; of code it can't read, Node says so only when it runs the file.
    const says = (e instanceof SyntaxError && spawnSync(process.execPath, [resolve(file)], { encoding: "utf8" }).stderr) || String(e.stack);
    const lines = says.split("\n");
    const own = lines.findIndex((l) => /^\s+at .*\bnode:/.test(l));
    throw new Error(`${file} can't be read.\n${lines.slice(0, own < 0 ? undefined : own).join("\n").trim()}`);
  });
  return settings;
}

/**
 * Whether a script is run by itself, and not used by another. Its folder may be a link to where an installer keeps it, and
 * then only one of the two is the file's own address.
 * @param {string} url
 */
export const isRun = (url) => Boolean(process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url)));

if (isRun(import.meta.url)) {
  const given = process.argv.slice(2);
  const check = given.includes("--check");
  const [file, ...only] = given.filter((a) => a !== "--check");
  const strange = [file, ...only].find((a, i) => a?.startsWith("-") || (i && !check));
  try {
    if (!file || strange) throw new Error(`${strange ? `"${strange}" means nothing here. ` : ""}Say which settings to use: node generate.mjs settings.mjs. Add --check to see whether the kit can be made, and write nothing; and the keys of some parts after it, to look at those alone.`);
    const settings = await settingsFrom(file);
    const { waits, ...made } = await generate(settings, { check, only, tell: console.error });
    // Of some parts alone, what isn't theirs isn't said.
    const [size, ...rest] = reportOf(only.length ? { ...made.kit, commit: "", skipped: [] } : made.kit, settings.parts);
    if (only.length) console.log([`Checked ${made.kit.components.map((c) => c.name).join(" and ")} alone, and nothing was written. ${size}`, ...rest].join("\n"));
    else if (check) console.log([`Checked, and nothing was written. ${waits.length ? "" : "The kit can be made: "}${size}`, ...waits, ...rest].join("\n"));
    else {
      write(settings.out, made);
      console.log(`${basename(settings.out)}: ${[size, ...rest].join("\n")}`);
    }
  } catch (e) {
    console.error(/** @type {Error} */ (e).message);
    process.exit(1);
  }
}
