// Opens an example in a browser, still and at twice the density, in the theme and the state asked for. At normal density
// a browser draws a 1.5px line as 1px and says so when asked; at twice, it is 1.5.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { fontFirst } from "./translate.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {import("playwright").CDPSession} CDPSession */
/** How a project turns its dark theme on: an attribute's value or a class on the page's root, or only the computer's own setting. */
/** @typedef {{ attribute: string, on: string, off?: string } | { class: string } | "computer"} Dark */
/**
 * @typedef {{
 *   root: string, dark?: Dark, theme?: "Light" | "Dark",
 *   force?: { selector: string, states: string[] }[], args?: import("./parts.mjs").Args, width?: number,
 * }} How `dark`: left out where the project has a light theme alone; `args`: what the example is given in its address, to see that it took it; `width`: how wide its part is made
 */

/** Shows an example, and gives the page it is on. @typedef {(url: string, how: How) => Promise<Page>} Show */

/** The browser's own protocol for each page shown: states are set through it, and rules read from it. @type {WeakMap<Page, CDPSession>} */
const sessions = new WeakMap();
/** The page's document, by the protocol's name for it. Asking for it again would drop the states set on it. @type {WeakMap<Page, number>} */
const documents = new WeakMap();
/** @param {Page} page */
export const sessionOf = (page) => {
  const session = sessions.get(page);
  if (!session) throw new Error("This page wasn't opened by openBrowser().");
  return session;
};

/** How a project puts in a package and runs it, by the lock file it keeps: another one's command would leave two of them. */
const PUTS_IN = { "pnpm-lock.yaml": ["pnpm add --save-dev", "pnpm exec"], "yarn.lock": ["yarn add --dev", "yarn"], "bun.lock": ["bun add --dev", "bunx"], "bun.lockb": ["bun add --dev", "bunx"], "package-lock.json": ["npm install --save-dev", "npx"] };
/** By the nearest one, in the folder or in one it is in. @param {string} from @returns {string[]} */
function putsIn(from) {
  const [, how] = Object.entries(PUTS_IN).find(([lock]) => existsSync(join(from, lock))) ?? [];
  const up = dirname(resolve(from));
  return how ?? (up === resolve(from) ? PUTS_IN["package-lock.json"] : putsIn(up));
}

/** Playwright, from the project the skill is used in. @param {string} from @returns {typeof import("playwright")} */
function playwright(from) {
  const require = createRequire(join(from, "package.json"));
  for (const name of ["@playwright/test", "playwright"]) {
    try {
      return require(name);
    } catch {
      // The next name, then the sentence below.
    }
  }
  const [add, run] = putsIn(from);
  throw new Error(`Playwright isn't installed in ${from}. Run: ${add} @playwright/test && ${run} playwright install chromium`);
}

/** So many pages are shown side by side: each is drawn by a process of its own, and one is left to all else. */
const AT_ONCE = Math.max(2, Math.min(6, availableParallelism() - 1));

/** Nothing moves while it is measured. */
const STILL = "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}";

/** The computer's own setting, light or dark: a page may follow it alone, or beside a switch of its own. @param {Page} page @param {boolean} night */
const setComputer = (page, night) => page.emulateMedia({ colorScheme: night ? "dark" : "light" });

/** A project's themes, by what turns its dark one on. @param {Dark} [dark] @returns {import("./kit-format.mjs").Theme[]} */
export const themesOf = (dark) => (dark ? ["Light", "Dark"] : ["Light"]);

/** Turns the dark theme on or off, on a page that is shown. @param {Page} page @param {Dark | undefined} dark @param {boolean} night */
export async function turn(page, dark, night) {
  await setComputer(page, night);
  if (!dark || dark === "computer") return;
  await page.evaluate(
    ({ dark, night }) => {
      const el = document.documentElement;
      if ("class" in dark) el.classList.toggle(dark.class, night);
      else if (night) el.setAttribute(dark.attribute, dark.on);
      else if (dark.off) el.setAttribute(dark.attribute, dark.off);
      else el.removeAttribute(dark.attribute);
    },
    { dark, night },
  );
}

/**
 * Runs in the page: every list of fonts in it, each that is in `to` changed for another, and the fonts the page loads
 * itself. First the lists as the CSS writes them, so that a variable is still what gives the text its font; then as each
 * element has it, for what no rule says: a button's font is the browser's own.
 * @param {{ written: boolean, to: string[][] }} what
 */
function fontLists({ written, to }) {
  /** @type {Set<string>} */
  const found = new Set();
  const next = new Map(/** @type {[string, string][]} */ (to));
  /** @param {CSSStyleDeclaration} style @param {string} name @param {string} list @param {string} loud */
  const read = (style, name, list, loud) => {
    found.add(list);
    const other = next.get(list);
    if (other) style.setProperty(name, other, loud);
  };
  /** @param {CSSStyleSheet | null} sheet @returns {CSSRule[]} */
  const rulesOf = (sheet) => {
    try {
      return [...(sheet?.cssRules ?? [])];
    } catch {
      return []; // A stylesheet from another address keeps its rules to itself.
    }
  };
  /** @param {CSSRule[]} rules */
  const walk = (rules) => {
    for (const rule of rules) {
      const { style, cssRules } = /** @type {{ style?: CSSStyleDeclaration, cssRules?: CSSRuleList }} */ (rule);
      // The name a face is given is no list.
      if (style && !(rule instanceof CSSFontFaceRule)) {
        for (const name of [...style]) if (name === "font-family" || name.startsWith("--")) read(style, name, style.getPropertyValue(name).trim(), style.getPropertyPriority(name));
      }
      walk(rule instanceof CSSImportRule ? rulesOf(rule.styleSheet) : [...(cssRules ?? [])]);
    }
  };
  if (written) for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) walk(rulesOf(sheet));
  else for (const el of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll("*"))) if (el.style) read(el.style, "font-family", getComputedStyle(el).fontFamily, "important");
  return { lists: [...found], loaded: [...document.fonts].map((f) => f.family.replace(/^["']|["']$/g, "").toLowerCase()) };
}

/** Puts the font each list is to be drawn in first, where it starts with one that comes with a computer. @param {Page} page @param {import("./translate.mjs").Fonts} [chosen] */
async function settleFonts(page, chosen) {
  for (const written of [true, false]) {
    const { lists, loaded } = await page.evaluate(fontLists, { written, to: [] });
    const to = lists.map((list) => [list, fontFirst(list, { loaded, chosen }) ?? ""]).filter(([, other]) => other);
    if (to.length) await page.evaluate(fontLists, { written, to });
  }
}

/** The element an example was shown for: the first its root finds. Every layer is looked for from this one, since a story may show more than one like it. */
export const MARKED = "[kit-part]";
/** What can have the keyboard. */
const FOCUSABLE = 'a[href], button:enabled, input:enabled:not([type="hidden"]), select:enabled, textarea:enabled, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex^="-"])';

/** An attribute as a stylesheet asks for it: a script marks a state with one, such as [data-hovered] or [data-state="open"]. */
export const ATTRIBUTE = /^\[([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([\w-]+)))?\]$/;

/** Storybook puts this in a story's place when the story fails. */
const FAILED = "body.sb-show-errordisplay";
/** What it keeps in each page for itself, hidden. A part's root may be a plain "button" or "h1", and those are in there too. */
const ITS_OWN = ".sb-preparing-story, .sb-preparing-docs, .sb-nopreview, .sb-errordisplay";

/**
 * Whether Storybook reads this from an address as it is: names and words of letters, digits, spaces, - and _, and colours.
 * Words that are a number would come as one.
 * @param {[string, import("./parts.mjs").Args[string]]} arg
 */
function fits([name, v]) {
  const plain = /^[\w -]+$/;
  return plain.test(name) && (typeof v !== "string" || (v.trim() !== "" && plain.test(v) && Number.isNaN(Number(v))) || /^#[\da-f]{3,8}$/i.test(v));
}
const given = (/** @type {import("./parts.mjs").Args} */ args) => Object.entries(args).filter(([, v]) => v !== undefined);

/** What a story is given, as its address says it. What an address can't say is given to the story itself. @param {import("./parts.mjs").Args} args */
export function inAddress(args) {
  const said = given(args).filter(fits).map(([name, v]) => `${name}:${typeof v === "boolean" || v === null ? "!" : ""}${v}`);
  return said.length ? `&args=${encodeURIComponent(said.join(";"))}` : "";
}

/** Storybook's own way to say things in a page. @typedef {{ last(name: string): any, on?(name: string, then: (it: any) => void): void, emit?(name: string, it: object): void }} Channel */

/**
 * Runs in the page before anything of its own: gives a story what its address couldn't, where it has that and offers it.
 * Storybook says what a story has right before it draws it, so it starts with all of it.
 * @param {import("./parts.mjs").Args} args
 */
function hand(args) {
  /** @type {Channel | undefined} */
  let channel;
  Object.defineProperty(globalThis, "__STORYBOOK_ADDONS_CHANNEL__", {
    configurable: true,
    get: () => channel,
    set: (/** @type {Channel | undefined} */ it) => {
      if (it === channel) return;
      channel = it;
      it?.on?.("storyPrepared", ({ id: storyId, args: has, argTypes }) => {
        const left = Object.entries(args).filter(([name, v]) => has[name] !== v && name in argTypes && (!Array.isArray(argTypes[name].options) || argTypes[name].options.includes(v)));
        if (left.length) it.emit?.("updateStoryArgs", { storyId, updatedArgs: Object.fromEntries(left) });
      });
    },
  });
}

/**
 * Runs in the page: what a story didn't take of what it is given. Storybook leaves out what the story has no control for,
 * or its control doesn't offer, and shows the story without.
 * @param {import("./parts.mjs").Args} args
 */
function untaken(args) {
  const { __STORYBOOK_ADDONS_CHANNEL__: channel } = /** @type {{ __STORYBOOK_ADDONS_CHANNEL__?: Channel }} */ (globalThis);
  const it = channel?.last("storyPrepared")?.[0];
  if (!it) return;
  const taken = { ...it.args, ...channel?.last("storyArgsUpdated")?.[0]?.args };
  const named = (/** @type {unknown[]} */ all, last = "and") => all.map((n) => JSON.stringify(n)).join(", ").replace(/, (?=[^,]*$)/, ` ${last} `);
  for (const [name, value] of Object.entries(args)) {
    if (value === undefined || taken[name] === value) continue;
    const has = Object.keys(it.argTypes);
    if (!has.includes(name)) return `has no arg called "${name}"${has.length ? `. It has ${named(has)}` : ", nor any other"}.`;
    const { options } = it.argTypes[name];
    return `doesn't take ${JSON.stringify(value)} for ${name}${Array.isArray(options) ? `, but ${named(options, "or")}` : ""}.`;
  }
}

/**
 * A page that shows one example after another.
 * @param {import("playwright").BrowserContext} context @param {import("./translate.mjs").Fonts | undefined} fonts
 * @param {Map<string, Error>} lost the examples that showed nothing, so that none is waited for twice
 * @returns {Promise<Show>}
 */
async function shower(context, fonts, lost) {
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  sessions.set(page, session);
  await session.send("Page.enable");

  /**
   * Shows an example. The page is the same one each time.
   * @param {string} url @param {How} how
   */
  return async (url, { root, dark, theme = "Light", force = [], args = {}, width }) => {
    const all = JSON.stringify(args);
    const which = `${url} ${root} ${all}`;
    const known = lost.get(which);
    if (known) throw known;
    // Before it loads: a script may ask the computer's setting only then.
    await setComputer(page, theme === "Dark");
    const { identifier } = await session.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${hand})(${all})` });
    const answer = await page.goto(url, { waitUntil: "load" }).finally(() => session.send("Page.removeScriptToEvaluateOnNewDocument", { identifier }));
    if (answer && !answer.ok() && answer.status() !== 304) throw new Error(`${url} isn't there (${answer.status()}).`);
    const beside = given(args).filter((a) => !fits(a)).map(([name, v]) => `${name}: ${JSON.stringify(v)}`);
    const miss = (/** @type {string} */ says) => {
      const error = new Error(`${url}${beside.length ? `, given ${[beside.slice(0, -1).join(", "), beside.at(-1)].filter(Boolean).join(" and ")},` : ""} ${says}`);
      lost.set(which, error);
      return error;
    };
    // A Storybook says when a story is there: its `play` is over by then, and its decorators' effects have run, one of which may set a theme.
    const told = await page.waitForFunction((failed) => {
      const { __STORYBOOK_ADDONS_CHANNEL__: channel } = /** @type {{ __STORYBOOK_ADDONS_CHANNEL__?: Channel }} */ (globalThis);
      return (!channel || document.querySelector(failed) || channel.last("storyRendered")) && { play: channel?.last("playFunctionThrewException")?.[0]?.message };
    }, FAILED, { timeout: 10_000 }).then((h) => h.jsonValue(), () => undefined);
    if (!told) throw miss("hasn't finished after 10 seconds: its play function, or what it loads, still runs.");
    if (told.play) throw miss(`isn't as its play function would have it: ${stripVTControlCharacters(told.play).split("\n")[0]}`);
    const refused = await page.evaluate(untaken, args);
    // One that fails says why, below.
    if (refused && !(await page.locator(FAILED).count())) throw new Error(`${url} ${refused} Check "args" in its map.`);
    await page.evaluate(({ own, failed }) => {
      if (!document.querySelector(failed)) for (const el of document.querySelectorAll(own)) el.remove();
    }, { own: ITS_OWN, failed: FAILED });
    await page.waitForSelector(`${root}, ${FAILED}`, { state: "attached", timeout: 10_000 }).catch(() => undefined);
    if (!(await page.locator(root).count().catch(() => 0)) || (await page.locator(FAILED).count())) {
      const words = await page.locator(`${FAILED} #error-message`).textContent({ timeout: 1000 }).catch(() => "");
      throw miss(words ? `shows an error: ${words.trim()}` : `shows no ${root}. Check "root" in its map.`);
    }
    await page.locator(root).first().evaluate((el, width) => {
      el.setAttribute("kit-part", "");
      if (!width) return;
      const s = getComputedStyle(el);
      const round = s.boxSizing === "border-box" ? 0 : [s.paddingLeft, s.paddingRight, s.borderLeftWidth, s.borderRightWidth].reduce((n, v) => n + parseFloat(v), 0);
      /** @type {HTMLElement} */ (el).style.cssText += `;width:${width - round}px !important;flex:none !important`;
    }, width);
    await page.addStyleTag({ content: STILL });
    await turn(page, dark, theme === "Dark");
    await settleFonts(page, fonts);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    documents.set(page, (await session.send("DOM.getDocument", { depth: 0 })).root.nodeId);
    for (const { selector, states } of force) {
      // In a browser what has :focus-visible has :focus too, and a reset may take the browser's own ring off there.
      const keys = states.includes("focus-visible") ? ["focus", "focus-visible"] : states.filter((s) => s === "focus");
      const pointed = states.filter((s) => s === "hover" || s === "active");
      const others = states.filter((s) => !/^(focus|focus-visible|hover|active|\[.*)$/.test(s));
      const within = [...(keys.length ? ["focus-within"] : []), ...pointed];
      const marks = states.flatMap((s) => {
        const [, name, ...values] = ATTRIBUTE.exec(s) ?? [];
        return name ? [{ name, value: values.find((v) => v !== undefined) ?? "" }] : [];
      });
      // The keyboard and the pointer are on what can have them, which in a field is its input, and what is round that knows.
      // A script marks one of these for it, and which of them only its own stylesheet asks.
      if (within.length || marks.length) await page.locator(selector).first().evaluate((el, { can, marks }) => {
        const on = el.matches(can) ? el : (el.querySelector(can) ?? el);
        for (let e = /** @type {Element | null} */ (on); e; e = e === el ? null : e.parentElement) {
          e.setAttribute("kit-on", e === on ? "on" : "within");
          for (const { name, value } of marks) e.setAttribute(name, value);
        }
      }, { can: FOCUSABLE, marks });
      const tell = async (/** @type {string} */ find, /** @type {string[]} */ forced) => {
        const { nodeIds } = await session.send("DOM.querySelectorAll", { nodeId: documents.get(page) ?? 0, selector: find });
        for (const nodeId of nodeIds) await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: forced });
      };
      if (within.length) {
        await tell('[kit-on="within"]', within);
        await tell('[kit-on="on"]', [...within, ...keys]);
      }
      const on = within.length ? await page.locator(selector).first().getAttribute("kit-on") : "";
      if (others.length) await session.send("CSS.forcePseudoState", { nodeId: await nodeOf(page, selector), forcedPseudoClasses: [...others, ...within, ...(on === "on" ? keys : [])] });
    }
    return page;
  };
}

/**
 * @param {{ from?: string, width?: number, fonts?: import("./translate.mjs").Fonts }} [options] `width`: the window's, which
 *   parts that fill their place take; `fonts`: those a person chose
 */
export async function openBrowser({ from = process.cwd(), width = 1024, fonts } = {}) {
  // On Linux a browser with no window rounds each letter to whole pixels unless it is told not to, and Figma never does.
  // And it paints again only what changed, so the edges there would be a shade off by when each came: a picture is painted whole.
  const browser = await playwright(from).chromium.launch({ args: ["--force-device-scale-factor=2", `--window-size=${width},700`, "--hide-scrollbars", "--font-render-hinting=none", "--disable-partial-raster"] });
  /** @type {Map<string, Error>} */
  const lost = new Map();
  const still = await browser.newContext({ viewport: null, reducedMotion: "reduce" });
  const show = await shower(still, fonts, lost);
  /** @type {import("playwright").BrowserContext | undefined} */
  let free;
  /** For a person who hasn't asked for less motion, in a window whose width can be changed. */
  const another = async () => shower((free ??= await browser.newContext({ viewport: { width: 1024, height: 700 }, reducedMotion: "no-preference" })), fonts, lost);
  /** @type {Show | undefined} */
  let sized;
  return {
    show,
    /** Shows an example in a window whose width can be changed, for a person who hasn't asked for less motion. @param {string} url @param {How} how */
    async sized(url, how) {
      sized ??= await another();
      return sized(url, how);
    },
    /**
     * Does something with each of them, several at a time, each time with a page that no other has by then.
     * @template One, Made
     * @param {readonly One[]} all @param {(one: One, show: Show) => Promise<Made>} make @param {{ sized?: boolean }} [how] `sized`: in windows whose width can be changed
     * @returns {Promise<({ made: Made } | { error: Error })[]>} what came of each, in their order
     */
    async each(all, make, { sized = false } = {}) {
      const pages = await Promise.all(Array.from({ length: Math.min(AT_ONCE, all.length) }, () => (sized ? another() : shower(still, fonts, lost))));
      /** @type {({ made: Made } | { error: Error })[]} */
      const came = [];
      let next = 0;
      await Promise.all(pages.map(async (page) => {
        for (let at = next++; at < all.length; at = next++) came[at] = await make(all[at], page).then((made) => ({ made }), (error) => ({ error }));
      }));
      return came;
    },
    close: () => browser.close(),
  };
}

/** The protocol's name for an element. @param {Page} page @param {string} selector */
export async function nodeOf(page, selector) {
  const { nodeId } = await sessionOf(page).send("DOM.querySelector", { nodeId: documents.get(page) ?? 0, selector });
  if (!nodeId) throw new Error(`There is no ${selector} on ${page.url().slice(0, 120)}.`);
  return nodeId;
}

/**
 * When a page has no file for the weight its words ask for: those it has the font in, the one the browser takes instead,
 * and whether it thickens that itself.
 * @param {Page} page @param {string} family @param {number} weight
 * @returns {Promise<{ has: string[], drawn: number, thickened: boolean } | undefined>}
 */
export const otherWeight = (page, family, weight) =>
  page.evaluate(({ name, weight }) => {
    const words = /** @type {Record<string, number>} */ ({ normal: 400, bold: 700 });
    const has = [...document.fonts].filter((f) => f.status !== "error" && f.family.replace(/^["']|["']$/g, "").toLowerCase() === name).map((f) => f.weight.split(" ").map((w) => words[w] ?? Number(w)));
    if (!has.length || has.some(([from, to = from]) => from <= weight && weight <= to)) return undefined;
    const near = has.map(([from, to = from]) => (weight < from ? from : to));
    const [lighter, bolder] = [Math.max(...near.filter((w) => w < weight)), Math.min(...near.filter((w) => w > weight))];
    // The rule of CSS: a regular looks up to 500 first, what is lighter than that below it, what is bolder above it.
    const up = lighter === -Infinity || (bolder < Infinity && (weight > 500 || (weight >= 400 && bolder <= 500)));
    const drawn = up ? bolder : lighter;
    return { has: [...new Set(has.map((w) => w.join(" to ")))], drawn, thickened: weight >= 600 && drawn < 600 };
  }, { name: family.toLowerCase(), weight });

/**
 * The font an element's words were drawn in, when it isn't the one they name: a page can name a font it never loads,
 * and is then as wide as another. A font the page loads under that name is taken at its word, since its file may call it by
 * another; one it loads under another name is another font.
 * @param {Page} page @param {string} selector @param {string} family @returns {Promise<string | undefined>}
 */
export async function otherFont(page, selector, family) {
  const nodeId = await nodeOf(page, selector);
  const drawn = async () => (await sessionOf(page).send("CSS.getPlatformFontsForNode", { nodeId })).fonts;
  let fonts = await drawn();
  if (!fonts.length) {
    // An element with no box of its own (display: contents) says nothing of its words until it has one.
    const el = page.locator(selector).first();
    const style = await el.getAttribute("style");
    await el.evaluate((e) => {
      /** @type {HTMLElement} */ (e).style.setProperty("display", "inline", "important");
      e.getBoundingClientRect(); // The browser lays it out now, and not when it next draws.
    });
    fonts = await drawn();
    await el.evaluate((e, style) => (style === null ? e.toggleAttribute("style", false) : e.setAttribute("style", style)), style);
  }
  const named = family.toLowerCase();
  const loaded = await page.evaluate((name) => [...document.fonts].some((f) => f.status === "loaded" && f.family.replace(/^["']|["']$/g, "").toLowerCase() === name), named);
  // A computer's own may have its weight after its name: "Inter Medium", but not "Interstate".
  const found = fonts.some((f) => (f.isCustomFont ? loaded : `${f.familyName.toLowerCase()} `.startsWith(`${named} `)));
  return found || !fonts.length ? undefined : fonts[0].familyName.replace(/^\.SF NS.*/, "the system's own font");
}
