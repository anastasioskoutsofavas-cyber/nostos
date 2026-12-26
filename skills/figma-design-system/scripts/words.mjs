// The words of a part: put into its example, read as they are drawn, and those no layer has.
import { MARKED } from "./browser.mjs";

/** @typedef {import("playwright").Page} Page */

/**
 * Puts words into an element that has one piece of text of its own, or is a field. Says how many pieces it has.
 * @param {Page} page @param {string} selector @param {string} words
 */
export const putWords = (page, selector, words) =>
  page.locator(selector).first().evaluate((el, words) => {
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el[el.value || !el.placeholder ? "value" : "placeholder"] = words;
      return 1;
    }
    if (el instanceof HTMLSelectElement && el.selectedOptions[0]) {
      el.selectedOptions[0].textContent = words;
      return 1;
    }
    const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (own.length === 1) own[0].textContent = words;
    return own.length;
  }, words);

/**
 * An element's words, as drawn: a field's are its value, or what stands there until it has one; spaces fold as they do on
 * the page, unless the element keeps them. Those of an element among them, as a bold word or a link, are part of them,
 * unless another layer has them. What is left out, or drawn otherwise, is said.
 * @param {Page} page @param {string} selector
 * @param {{ mapped: string[], whole: boolean }} what `mapped`: the elements other layers have; `whole`: not only its own words, as
 *   a property's are
 */
export const wordsOf = (page, selector, what) =>
  page.locator(selector).first().evaluate((el, { mapped, whole }) => {
    if (el instanceof HTMLInputElement || (el instanceof HTMLTextAreaElement && !el.value)) return { words: (el.type === "password" ? "•".repeat(el.value.length) : el.value) || el.placeholder, says: [] };
    if (el instanceof HTMLSelectElement) return { words: el.selectedOptions[0]?.label ?? "", says: [] };
    const theirs = mapped.flatMap((m) => [...document.querySelectorAll(m)]).filter((e) => e !== el);
    const type = (/** @type {Element} */ e) => {
      const s = getComputedStyle(e);
      return [s.color, s.font, s.letterSpacing, s.textTransform, s.textDecorationLine, s.backgroundColor].join();
    };
    /** @type {string[]} */
    const left = [];
    /** @type {string[]} */
    const styled = [];
    // What stands between two words, such as an icon, is none: it only parts them.
    const APART = "\u0000";
    /** @param {Node} n @returns {string} */
    const take = (n) => {
      if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? "";
      if (n.nodeName === "BR") return "\u2028";
      if (!(n instanceof Element) || !n.getClientRects().length || /absolute|fixed/.test(getComputedStyle(n).position)) return "";
      const words = n.textContent?.trim();
      if (!(n instanceof HTMLElement) || !words || theirs.some((t) => t === n || n.contains(t))) return APART;
      if (!whole || getComputedStyle(n).display !== "inline") {
        left.push(words);
        return APART;
      }
      if (type(n) !== type(el)) styled.push(words);
      return [...n.childNodes].map(take).join("");
    };
    const all = [...el.childNodes].map(take).join("");
    const { whiteSpace } = getComputedStyle(el);
    // Only the lines are kept, not the room before them.
    const lines = whiteSpace === "pre-line" ? all.replaceAll("\n", "\u2028") : all;
    const words = lines.replaceAll(APART, "");
    const kept = /^(pre|pre-wrap|break-spaces)$/.test(whiteSpace) ? words : words.replace(/[^\S\u2028]+/g, " ").replace(/ ?\u2028 ?/g, "\u2028").trim();
    const named = (/** @type {string[]} */ words) => words.map((w) => `"${w}"`).join(", ");
    return {
      words: kept.replaceAll("\u2028", "\n"),
      says: [
        ...(left.length ? [`It leaves out ${named(left)}, which stands in a box of its own. Give that a layer.`] : []),
        ...(styled.length ? [`In the code ${named(styled)} looks otherwise than the rest of its words, and is drawn as they are.`] : []),
        ...(all.split(APART).filter((piece) => piece.trim()).length > 1 ? ["Its words stand on both sides of something else, and are drawn in one piece."] : []),
        ...(kept.trim() ? [] : ['It has no words. Point "at" at the element that holds them.']),
      ],
    };
  }, what);

/**
 * What shows in an element: words, a field's too, or a drawing by its shapes; `prop`: the property it is by.
 * @typedef {{ words?: string, drawing?: string, prop?: string }} Shown
 */

/**
 * Everything that shows in an element, in the order of the page.
 * @param {Page} page @param {string} at
 * @param {{ but?: string[], by?: { prop: string, at: string[] }[] }} [where] `but`: the elements to leave out; `by`: those a property gives
 * @returns {Promise<Shown[] | undefined>} nothing for one that isn't seen itself
 */
export const showsIn = (page, at, { but = [], by = [] } = {}) =>
  page.locator(at).first().evaluate(
    (el, { but, by }) => {
      const without = but.map((find) => document.querySelector(find));
      const props = new Map(by.flatMap(({ prop, at }) => at.map((find) => [document.querySelector(find), prop])));
      const seen = (/** @type {Element} */ e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
      const GEOMETRY = ["d", "points", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "x1", "y1", "x2", "y2", "href", "xlink:href"];
      /** @type {Shown[]} */
      const all = [];
      /** @param {Element} e @param {string} [round] the property of what it is in */
      const walk = (e, round) => {
        const { display, overflowX } = getComputedStyle(e);
        const { width, height } = e.getBoundingClientRect();
        // Words for a screen reader alone are kept in a box of one point.
        if (without.includes(e) || (display !== "contents" && !seen(e)) || (overflowX !== "visible" && Math.min(width, height) <= 1)) return;
        const prop = props.get(e) ?? round;
        const add = (/** @type {Shown} */ it) => void all.push({ ...it, ...(prop && { prop }) });
        if (e.localName === "svg") {
          const shapes = [...e.querySelectorAll("path,circle,ellipse,rect,line,polyline,polygon,use,text")].filter((s) => !s.closest("defs,clipPath,mask,symbol,marker,pattern") && seen(s));
          // Its shapes as they are written: how large it is, and its colours, are compared by themselves.
          if (shapes.length) add({ drawing: shapes.map((s) => [s.localName, ...GEOMETRY.map((a) => s.getAttribute(a) ?? "")].join(" ").trim()).join("|") });
        } else if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement) {
          if (!/^(checkbox|radio|range|color|hidden|image|password)$/.test(e.type)) add({ words: e.value || e.placeholder });
        } else if (e instanceof HTMLSelectElement) add({ words: e.selectedOptions[0]?.label ?? "" });
        else for (const n of e.childNodes) {
          if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) add({ words: n.textContent });
          else if (n.nodeType === Node.ELEMENT_NODE) walk(/** @type {Element} */ (n), prop);
        }
      };
      walk(el);
      return seen(el) ? all : undefined;
    },
    { but, by },
  );

/**
 * What shows in a part, or takes room in it, and no layer draws: words, a field's too, drawings, pictures, and boxes with nothing
 * in them.
 * @param {Page} page
 * @param {{ shown: string[], told: string[], mapped: string[] }} what `shown`: the elements whose layers show all that is in them;
 *   `told`: those whose layers show the words in them; `mapped`: every layer's
 * @returns {Promise<string[]>}
 */
export const leftOut = (page, what) =>
  page.locator(MARKED).first().evaluate(
    (part, { shown, told: worded, mapped }) => {
      const [theirs, texts, own] = [shown, worded, mapped].map((all) => all.map((at) => document.querySelector(at)));
      /** @type {string[]} */
      const left = [];
      const add = (/** @type {string} */ words) => {
        const all = words.replace(/\s+/g, " ").trim();
        if (all) left.push(`"${all.length > 40 ? `${all.slice(0, 40)}…` : all}"`);
      };
      const paints = (/** @type {CSSStyleDeclaration} */ s) =>
        [s.backgroundColor, ...s.boxShadow.split(/,(?![^(]*\))/)].some((c) => !/^none$|rgba\(.*, 0\)|\/ 0\)/.test(c)) || s.backgroundImage !== "none" ||
        ["top", "right", "bottom", "left"].some((side) => !/none|hidden/.test(s.getPropertyValue(`border-${side}-style`)) && parseFloat(s.getPropertyValue(`border-${side}-width`)) && !/rgba\(.*, 0\)|\/ 0\)/.test(s.getPropertyValue(`border-${side}-color`)));
      /** Whether a box with nothing in it is seen, by itself or by what its CSS puts in it, or takes room in its row. @param {Element} e */
      const stands = (e) => {
        const s = getComputedStyle(e);
        const { width, height } = e.getBoundingClientRect();
        const row = getComputedStyle(/** @type {Element} */ (e.parentElement));
        const across = s.display.startsWith("inline") || (/flex/.test(row.display) && !row.flexDirection.startsWith("column"));
        const put = ["::before", "::after"].map((which) => getComputedStyle(e, which)).filter((p) => !/^(none|normal)$/.test(p.content) && p.display !== "none");
        return (width && height && paints(s)) || put.some((p) => p.content !== '""' || paints(p)) || (!/absolute|fixed/.test(s.position) && (across ? width : height) > 0.5);
      };
      /** @param {Element} e @param {boolean} [told] whether the words round it, its own among them, are told already */
      const look = (e, told = texts.includes(e)) => {
        const { display, overflowX } = getComputedStyle(e);
        const { width, height } = e.getBoundingClientRect();
        const found = left.length;
        if (theirs.includes(e) || (display !== "contents" && !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return;
        // Words for a screen reader alone are kept in a box of one point.
        if (overflowX !== "visible" && Math.min(width, height) <= 1) return;
        if (e.matches("svg,img,picture,video,canvas,iframe,object,embed")) {
          if (!own.includes(e)) left.push(`${/^[aeiou]|^svg/.test(e.localName) ? "an" : "a"} <${e.localName}>`);
        } else if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) {
          // A field's words are drawn by a layer at the field itself. A box to tick has none.
          if (texts.includes(e) || /^(checkbox|radio|range|color|hidden|image)$/.test(e.type)) return;
          add(e instanceof HTMLSelectElement ? (e.selectedOptions[0]?.label ?? "") : e.value || e.placeholder);
        } else {
          const words = [...e.childNodes].map((n) => (n.nodeType === Node.TEXT_NODE ? n.textContent : "")).join(" ");
          const whole = words.trim() !== "" && !theirs.some((t) => e.contains(t));
          if (!told) add(whole ? /** @type {HTMLElement} */ (e).innerText : words);
          for (const c of e.children) look(c, told || whole || texts.includes(c));
          if (left.length === found && !words.trim() && !e.textContent?.trim() && ![...theirs, ...own].some((t) => e.contains(t)) && stands(e)) left.push(`<${[e.localName, ...e.classList].join(" ")}>`);
        }
      };
      look(part);
      return left.length > 5 ? [...left.slice(0, 4), `${left.length - 4} more`] : left;
    },
    what,
  );
