// Where a layer stands in the box that holds it: whether it fills it, and where it is when its CSS takes it out of the row,
// or moves it from there. Both are found by asking the page: make the box larger, and see what grows and what stays. It
// works through wrappers, margins, shares of a size and moves, which reading the CSS would not.
import { declarations } from "./measure.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {"left" | "right" | "middleX" | "top" | "bottom" | "middleY"} Side */
/** @typedef {{ path: string, css: string }} From a CSS property, and the element that has it */
/**
 * A copy whose place in the code the map leaves out: the `nth` of `many` whose elements are `of` its part. One in another
 * of the `parts`, or in a layer `beside` it, is theirs.
 * @typedef {{ of: string, nth: number, many: number, parts: string[], beside: string[] }} Copied
 */

/**
 * How a layer stands in the box that holds it. `path`: its element; `paint`: how late the browser paints it; `hidden`: it
 * isn't drawn, and takes no room; `clear`: it takes its room, and nobody sees it; `faded`: how much of it the elements
 * between them leave to see; `between`: those of them that draw something, or lay out what they hold; `altered`: the CSS of theirs
 * that changes how it looks; `share`: it is in the row, `wide`,
 * and gets this much of the width its box gets, which shows; `short`: so it does, but ends or starts short of its box's edge;
 * `deep`: it is as much taller as its box is; `room`: how wide its words' element is, where it cuts them short,
 * or is wider than they are, and not for the box's sake; `beyond`: how much of it a margin pulls out of the box, at which side; `out`: it
 * is out of the row; `like`: how many elements a copy's could be, when that doesn't tell which it is.
 * @typedef {{
 *   paint: number, path?: string, hidden?: boolean, clear?: boolean, faded?: number, between?: string[], altered?: string[], share?: number, wide?: number, short?: { share: number, wide: number }, deep?: boolean,
 *   room?: number, beyond?: Record<string, number>, out?: boolean, like?: number,
 * }} Standing
 */

/**
 * Runs in the page.
 * @param {{ find: string | Copied, box: string | null, root: string, words: boolean, slot?: boolean }} what `box`: the element of the
 *   layer that holds it, if it has one; `words`: it is its element's own words; `slot`: the box is a copy with this in a slot of its, so
 *   what is between them is the other part's to draw
 * @returns {Standing & { moves?: From[], sides?: Partial<Record<Side, number>>, by?: Partial<Record<Side, From>> }}
 *   `moves`: in the row, but moved from its place there, by these; `by`: what puts it as far from a side as it is
 */
function standing({ find, box: at, root, words, slot = false }) {
  const one = (/** @type {string} */ s) => document.querySelector(s);
  const box = /** @type {HTMLElement | null} */ (at === null ? null : one(at));
  const copied = (/** @type {Copied} */ { of, parts, beside }) => {
    const theirs = beside.map(one);
    return [...(box?.querySelectorAll(of) ?? [])].filter((e) => {
      if (theirs.includes(e)) return false;
      for (let p = e.parentElement; p && p !== box; p = p.parentElement) if (theirs.includes(p) || parts.some((s) => p?.matches(s))) return false;
      return true;
    });
  };
  const alike = typeof find === "string" ? [] : copied(find);
  const el = typeof find === "string" ? one(find) : alike.length === find.many ? alike[find.nth] : null;
  const inside = box?.contains(el);
  /** @type {Element | null} */
  let out = null;
  let paint = 0;
  let faded = 1;
  /** @type {HTMLElement[]} */
  const chain = [];
  for (let e = el; e && e !== (inside ? box : one(root)); e = e.parentElement) {
    chain.push(/** @type {HTMLElement} */ (e));
    const s = getComputedStyle(e);
    if (e !== el && !slot) faded *= Number(s.opacity);
    if ((e === el || !slot) && /absolute|fixed/.test(s.position)) out = e;
    const inRow = /flex|grid/.test(e.parentElement ? getComputedStyle(e.parentElement).display : "");
    const raised = s.position !== "static" || s.opacity !== "1" || [s.transform, s.translate, s.scale, s.rotate, s.filter].some((v) => v !== "none");
    // The outermost says: what is in it is painted with it.
    if (raised || (inRow && s.zIndex !== "auto")) paint = (parseInt(s.zIndex) || 0) + 0.5;
  }
  // One that isn't drawn stands nowhere.
  if (!el) return { paint, like: alike.length };
  if (!el.getClientRects().length) return { paint, ...(getComputedStyle(el).display === "contents" ? {} : { hidden: true }) };
  const seen = (/** @type {Element} */ e) => getComputedStyle(e).visibility === "visible";
  // What a box that nobody sees holds is out of sight with it. Its own opacity is read with it.
  const clear = !faded || (!seen(el) && !(inside && box && !seen(box)));

  /** What is measured while an element has other styles, for a moment. @template T @param {HTMLElement} e @param {Record<string, string>} styles @param {() => T} measure */
  const given = (e, styles, measure) => {
    const was = e.getAttribute("style");
    for (const [p, v] of Object.entries(styles)) e.style.setProperty(p, v, "important");
    const found = measure();
    // Chromium leaves an empty one behind when a style it was only given here is taken off with removeAttribute.
    if (was === null) e.toggleAttribute("style", false);
    else e.setAttribute("style", was);
    return found;
  };
  /** A box of no height, or no width, that shows nothing: it cuts off what it holds, or all of that is so too. @param {Element} e @returns {boolean} */
  const empty = (e) => {
    const s = getComputedStyle(e);
    const { width, height } = e.getBoundingClientRect();
    if (!e.getClientRects().length) return s.display !== "contents";
    if ((width && height) || s.boxShadow !== "none" || e.matches("svg *")) return false;
    return s.overflow !== "visible" || s.contentVisibility === "hidden" || (e.children.length > 0 && [...e.childNodes].every((n) => (n instanceof Element ? empty(n) : !n.textContent?.trim())));
  };
  // A panel that is shut: without it, everything stands where it did.
  const shut = chain.filter(empty).some((e) => {
    const around = () => [e.parentElement, ...(e.parentElement?.children ?? [])].flatMap((n) => (n && n !== e ? [n.getBoundingClientRect()] : [])).flatMap(({ x, y, width, height }) => [x, y, width, height]);
    const was = around();
    return given(/** @type {HTMLElement} */ (e), { display: "none" }, around).every((n, i) => Math.abs(n - was[i]) < 0.5);
  });
  const auto = (/** @type {Element} */ e, /** @type {string} */ side) => String(e.computedStyleMap().get(side)) === "auto";
  const pathOf = (/** @type {Element} */ of) => {
    const steps = [];
    for (let e = of; e.parentElement; e = e.parentElement) steps.unshift(`:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`);
    return [":root", ...steps].join(" > ");
  };
  const spot = () => [el.getBoundingClientRect().x, el.getBoundingClientRect().y];
  // What moves it from where the layout puts it, across or down: each is taken out for a moment.
  const moves = (out ? [] : slot ? chain.slice(0, 1) : chain).flatMap((e) => {
    const s = getComputedStyle(e);
    /** @type {{ to: Record<string, string>, names: string[] }[]} */
    const ways = [
      ...(s.translate === "none" ? [] : [{ to: { translate: "none" }, names: ["translate", "translate"] }]),
      ...(/^matrix\(1, 0, 0, 1,/.test(s.transform) ? [{ to: { transform: "none" }, names: ["transform", "transform"] }] : []),
      ...(s.position === "relative" ? [{ to: { inset: "auto" }, names: [auto(e, "left") ? "right" : "left", auto(e, "top") ? "bottom" : "top"] }] : []),
    ];
    return ways.flatMap(({ to, names }) => {
      const [is, was] = [spot(), given(e, to, spot)];
      return names.flatMap((css, way) => (Math.abs(is[way] - was[way]) < 0.5 ? [] : [{ way, path: pathOf(e), css }]));
    });
  });
  const px = (/** @type {Element} */ e, /** @type {string[]} */ ...names) => names.reduce((n, p) => n + parseFloat(getComputedStyle(e).getPropertyValue(p)), 0);
  const EDGES = { across: ["padding-left", "padding-right", "border-left-width", "border-right-width"], down: ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"] };
  /** How many things stand in an element's row, or its lines. @param {Element} e @returns {number} */
  const holds = (e) =>
    [...e.childNodes].reduce((n, c) => {
      if (!(c instanceof Element)) return n + (c.nodeType === Node.TEXT_NODE && c.textContent?.trim() ? 1 : 0);
      const { display, position } = getComputedStyle(c);
      const { width, height } = c.getBoundingClientRect();
      return n + (display === "contents" ? holds(c) : /absolute|fixed/.test(position) || !(width && height) ? 0 : 1);
    }, 0);
  // The elements between that have a box, the nearest first.
  const wraps = (inside && !slot ? chain.slice(1) : []).filter((e) => getComputedStyle(e).display !== "contents");
  const between = wraps.filter((e) => {
    const s = getComputedStyle(e);
    const shows = [s.backgroundColor, ...s.boxShadow.split(/,(?![^(]*\))/)].some((c) => !/^none$|rgba\(.*, 0\)|\/ 0\)/.test(c));
    return shows || s.backgroundImage !== "none" || px(e, ...EDGES.across, ...EDGES.down) > 0 || holds(e) > 1;
  });
  const PLAIN = { rotate: "none|0deg", scale: "none|1", filter: "none", "clip-path": "none", "mask-image": "none", "mix-blend-mode": "normal", zoom: "1" };
  const altered = [...new Set(wraps.flatMap((e) => {
    const s = getComputedStyle(e);
    // One that is only moved looks as it did.
    return [...(/^(none|matrix\(1, 0, 0, 1,.*)$/.test(s.transform) ? [] : ["transform"]), ...Object.entries(PLAIN).flatMap(([css, none]) => ([...none.split("|"), ""].includes(s.getPropertyValue(css)) ? [] : [css]))];
  }))];
  const named = (/** @type {Element} */ e) => `<${[e.localName, ...e.classList].join(" ")}>`;
  const how = {
    paint, path: pathOf(el), ...(shut ? { hidden: true } : {}), ...(clear ? { clear } : faded < 1 ? { faded } : {}), ...(out ? { out: true } : moves.length ? { moves } : {}),
    ...(between.length ? { between: between.map(named) } : {}), ...(altered.length ? { altered } : {}),
  };
  // A box that isn't drawn has no sides.
  if (!box?.getClientRects().length || !inside) return how;

  // A field's words are the browser's to place, also where the page holds them (<textarea>).
  const own = [...el.childNodes].filter((n) => words && n.nodeType === Node.TEXT_NODE && n.textContent?.trim() && !el.matches("textarea"));
  /** The block an element's words stand in. */
  const blockOf = (/** @type {Element} */ e) => {
    let block = e;
    while (getComputedStyle(block).display === "inline" && block.parentElement) block = block.parentElement;
    return block;
  };
  const size = () => [box.getBoundingClientRect().width, box.getBoundingClientRect().height];
  const MORE = 8;
  // A box in a line of text has no width of its own to change.
  const larger = getComputedStyle(box).display === "inline" ? ["padding-right", "padding-bottom"] : ["width", "height"];
  const free = { flex: "none", "min-width": "0", "max-width": "none", "min-height": "0", "max-height": "none" };
  /** What is measured while the box is larger, for a moment. @template T @param {() => T} measure @param {string[]} [ways] @param {number} [by] @returns {T} */
  const grown = (measure, ways = larger, by = MORE) => given(box, { ...free, ...Object.fromEntries(ways.map((p) => [p, `${px(box, p) + by}px`])) }, measure);

  /** A layer's edges in Figma, where words, and a box that stands in a line of them, are as tall as the line. @param {Element} e @param {Range} [range] */
  const edges = (e, range) => {
    const r = (range ?? e).getBoundingClientRect();
    const s = getComputedStyle(e);
    const letters = range ? range.getClientRects()[0].height : r.height - px(e, "padding-top", "padding-bottom", "border-top-width", "border-bottom-width");
    const room = ((range || (s.display === "inline" && !e.matches("svg,img,video,canvas"))) && parseFloat(s.lineHeight) - letters) || 0;
    // Half of the line's room is over the letters, down to a whole pixel of the screen.
    const over = Math.floor((room / 2) * devicePixelRatio) / devicePixelRatio;
    return { left: r.left, right: r.right, top: r.top - over, bottom: r.bottom + room - over };
  };
  /** The room a block has for its lines. @param {Element} e */
  const within = (e) => {
    const r = e.getBoundingClientRect();
    const [left, right, top, bottom] = ["left", "right", "top", "bottom"].map((side) => px(e, `padding-${side}`, `border-${side}-width`));
    return { left: r.left + left, right: r.right - right, top: r.top + top, bottom: r.bottom - bottom };
  };

  /**
   * The element between that makes other room than the layer in it: as large as that for a moment, the outermost of them
   * moves something, or the layer. One that hides what runs over its edge does so too.
   * @param {Record<"left" | "right" | "top" | "bottom", number>} layer
   */
  const roomy = (layer) => {
    const outer = wraps.at(-1);
    if (!outer || /table/.test(getComputedStyle(outer).display)) return;
    const differ = (/** @type {Element} */ e) => {
      const r = edges(e);
      return [Math.abs(r.left - layer.left) > 0.5 || Math.abs(r.right - layer.right) > 0.5, Math.abs(r.top - layer.top) > 0.5 || Math.abs(r.bottom - layer.bottom) > 0.5];
    };
    const cuts = (/** @type {Element} */ e) => {
      const r = e.getBoundingClientRect();
      return getComputedStyle(e).overflowX !== "visible" && (layer.left < r.left - 0.5 || layer.right > r.right + 0.5 || layer.top < r.top - 0.5 || layer.bottom > r.bottom + 0.5);
    };
    const [across, down] = differ(outer);
    const others = [box, ...box.querySelectorAll("*")].filter((e) => !outer.contains(e) && (e === box || !e.contains(outer)));
    const rects = () => others.flatMap((e) => Object.values(e.getBoundingClientRect().toJSON()).slice(0, 4));
    const row = getComputedStyle(/** @type {Element} */ (outer.parentElement));
    const stands = /flex/.test(row.display) && (row.flexDirection.startsWith("column") ? down : across);
    const size = (/** @type {string} */ side, /** @type {number} */ n) => ({ [side]: `${n}px`, [`min-${side}`]: "0", [`max-${side}`]: "none" });
    const as = {
      ...(across ? size("width", layer.right - layer.left) : {}), ...(down ? size("height", layer.bottom - layer.top) : {}), ...(stands ? { flex: "none" } : {}),
      ...(getComputedStyle(outer).display === "inline" ? { display: "inline-block", "vertical-align": "top" } : {}),
    };
    const was = [layer.left, layer.top, ...rects()];
    const now = across || down ? given(outer, as, () => [outer.getBoundingClientRect().left, outer.getBoundingClientRect().top, ...rects()]) : was;
    return now.some((n, i) => Math.abs(n - was[i]) > 0.5) ? (wraps.find((e) => differ(e).includes(true)) ?? outer) : wraps.find(cuts);
  };

  if (!out) {
    const block = words ? blockOf(el) : el;
    const wide = () => block.getBoundingClientRect().width;
    const at = block.getBoundingClientRect();
    // What stands in another line of a grid, or of a row that wraps, is not beside it.
    const beside = chain.flatMap((e) => {
      const { display, flexWrap } = getComputedStyle(e.parentElement ?? e);
      const inLine = (/** @type {DOMRect} */ r) => (/flex/.test(display) && flexWrap === "nowrap") || (r.top < at.bottom - 0.5 && r.bottom > at.top + 0.5);
      return [...(e.parentElement?.children ?? [])].filter((n) => n !== e && n.getClientRects().length && !/absolute|fixed/.test(getComputedStyle(n).position)).map((n) => n.getBoundingClientRect()).filter(inLine);
    });
    const [leads, follows] = [beside.some((r) => r.right <= at.left + 0.5), beside.some((r) => r.left >= at.right - 0.5)];
    const range = document.createRange();
    range.selectNodeContents(el);
    const { textAlign, direction } = getComputedStyle(el);
    const room = wide() - px(block, ...EDGES.across);
    const spare = room - range.getBoundingClientRect().width;
    const lines = new Set([...range.getClientRects()].filter((r) => r.width).map((r) => Math.round(r.top))).size;
    const start = /^(-webkit-)?(left|justify|auto)$/.test(textAlign) || textAlign === (direction === "rtl" ? "end" : "start");
    const cut = getComputedStyle(block).textOverflow === "ellipsis";
    // Words at the start of their block stand there however wide it is, and more of them would break where it ends. Some that
    // only just fit would break in Figma as they are: letters can be a little wider there.
    const breaks = lines > 1 || spare > (start ? 1 + (room - spare) * 0.02 : 1);
    // Those that stand in the box itself do so too, alone in it. In a row they are as wide as they are, and in its middle the
    // box puts them there. A textarea's fill it whatever its display is.
    const alone = box.matches("textarea") || (start && holds(box) === 1 && /^(block|inline-block|flow-root|list-item|table-cell)$/.test(getComputedStyle(box).display));
    const shows = !words || (cut && spare < -0.5) || (block === box ? alone && breaks : cut || follows || breaks);
    // Only across: one with a ratio would grow with the box's height. One that inherits its width has another as soon as the
    // box is given its own, so the two are compared that way.
    const [as, more] = [0, MORE].map((by) => grown(wide, larger.slice(0, 1), by));
    const share = Math.round(((more - as) / MORE) * 100) / 100;
    // One the code gives a width, and squeezes, only seems to share.
    const squeezed = share < 1 && /px$/.test(String(block.computedStyleMap().get("width")));
    // Alone in its row, and narrower than that, it grows with its box and doesn't fill it: calc(100% - 40px), or the second column of a grid.
    const there = box.getBoundingClientRect().width - px(box, ...EDGES.across) - chain.reduce((n, e) => n + px(e, "margin-left", "margin-right") + (e === el ? 0 : px(e, ...EDGES.across)), 0);
    const short = !leads && !follows && there - wide() > 0.5;
    // More words would widen it, not break where these end: then how wide it is now isn't theirs. Letters further apart tell.
    const apart = () => `${(parseFloat(getComputedStyle(el).letterSpacing) || 0) + (spare + MORE) / range.toString().length}px`;
    const yields = words && block !== box && start && lines === 1 && spare > 0.5 && share > 0 && share < 1 && !follows
      && given(/** @type {HTMLElement} */ (el), { "letter-spacing": apart(), "word-break": "break-all" }, wide) - wide() > 0.5;
    if (yields && !leads) Object.assign(how, { share: 1, wide: wide() });
    else if (shows && share > 0 && !squeezed) Object.assign(how, short ? { short: { share, wide: wide() } } : { share, wide: wide() });
    const tall = () => el.getBoundingClientRect().height;
    const [low, high] = words ? [0, 0] : [0, MORE].map((by) => grown(tall, larger.slice(1), by));
    if (Math.abs(high - low - MORE) < 0.5 && Math.abs(low - tall()) < 0.5) Object.assign(how, { deep: true });
    // The block round a box in a line of text is none of its words'.
    if (words && box.contains(block) && ((cut && spare < -0.5) || (block !== box && spare > 0.5 && (share < 1 || short) && !yields))) Object.assign(how, { room });
    if (!moves.length && !between.length) {
      const layer = edges(el, words && own.length ? range : undefined);
      const { left, right, top, bottom } = within(block);
      if (words && ("share" in how || "room" in how || lines > 1)) Object.assign(layer, { left, right });
      // How tall its lines are only the block says, where they have no height of their own, or some are cut off.
      if (words && (getComputedStyle(el).lineHeight === "normal" || getComputedStyle(block).webkitLineClamp !== "none")) Object.assign(layer, { top, bottom });
      const other = roomy(layer);
      if (other) Object.assign(how, { between: [named(other)] });
    }
    const [a, b] = [el.getBoundingClientRect(), box.getBoundingClientRect()];
    const past = { Left: b.left + px(box, "border-left-width") - a.left, Right: a.right - b.right + px(box, "border-right-width"), Top: b.top + px(box, "border-top-width") - a.top, Bottom: a.bottom - b.bottom + px(box, "border-bottom-width") };
    const beyond = Object.fromEntries(Object.entries(past).filter(([side, n]) => !moves.length && n > 0.5 && chain.some((e) => px(e, `margin-${side.toLowerCase()}`) < 0)));
    if (Object.keys(beyond).length) Object.assign(how, { beyond });
    if (!moves.length) return how;
  }
  const set = ["left", "right", "top", "bottom"].filter((side) => out && !auto(out, side));
  const mine = () => {
    if (!own.length) return edges(el);
    const range = document.createRange();
    range.setStartBefore(own[0]);
    range.setEndAfter(own[own.length - 1]);
    const e = edges(el, range);
    const lines = new Set([...range.getClientRects()].filter((r) => r.width).map((r) => Math.round(r.top)));
    if (lines.size < 2 && getComputedStyle(el).textOverflow !== "ellipsis") return e;
    // Words that break, or are cut short, do so at the edges of their block.
    const { left, right } = within(blockOf(el));
    return { ...e, left, right };
  };
  /** How far each of its edges is from the box's. @returns {Record<string, number>} */
  const now = () => {
    const [a, b] = [mine(), edges(box)];
    return { left: a.left - b.left, right: b.right - a.right, top: a.top - b.top, bottom: b.bottom - a.bottom };
  };

  const [before, small] = [now(), size()];
  const [after, large] = grown(() => [now(), size()]);

  /** @type {Partial<Record<Side, number>>} */
  const sides = {};
  /** @type {Partial<Record<Side, From>>} */
  const by = {};
  for (const [way, [near, far, middle]] of /** @type {[Side, Side, Side][]} */ ([["left", "right", "middleX"], ["top", "bottom", "middleY"]]).entries()) {
    const grew = large[way] - small[way];
    // Some boxes won't grow: then it is as far from their start as it is drawn.
    const [a, b] = [near, far].map((side) => (grew > MORE / 2 ? Math.abs(after[side] - before[side]) : side === near ? 0 : MORE));
    const alike = Math.abs(a - b) < 0.5;
    // As large as it was, and half of what is new on either side of it.
    if (alike && Math.abs(a + b - grew) < 0.5) sides[middle] = (before[near] - before[far]) / 2;
    else {
      // One that keeps its distance from both is as large as they leave it.
      if (alike || a < b) sides[near] = before[near];
      if (alike || b < a) sides[far] = before[far];
    }
    for (const side of [near, far, middle].filter((s) => s in sides)) {
      const css = [side, near, far].find((s) => s !== middle && set.includes(s));
      const from = out && css ? { path: pathOf(out), css } : moves.find((m) => m.way === way);
      if (from) by[side] = from;
    }
  }
  return { ...how, sides, by };
}

/**
 * How a layer stands in its box, and what moves it (`moved`) from its place in the row; when it is out of the row, or
 * moved, how far it is from the sides it keeps to, or from the middle. There are no such `fields` where the box that holds
 * it has no element of its own to measure from.
 * @param {Page} page @param {Parameters<typeof standing>[0]} what
 * @returns {Promise<Standing & { moved?: string, fields?: Record<string, import("./kit-format.mjs").Value<number>> }>}
 */
export async function placeOf(page, what) {
  const { moves = [], sides, by = {}, ...how } = await page.evaluate(standing, what);
  /** @type {Map<string, (css: string) => string>} */
  const written = new Map();
  for (const { path } of [...moves, ...Object.values(by)]) if (!written.has(path)) written.set(path, await declarations(page, path));
  const says = (/** @type {From} */ { path, css }) => written.get(path)?.(css);
  const moved = [...new Set(moves.map(says))].join(", ");
  const fields = Object.entries(sides ?? {}).map(([side, n]) => {
    const from = by[/** @type {Side} */ (side)];
    return [side, { value: Math.round(n * 100) / 100 + 0, plain: `${from ? says(from) : "measured where it is drawn"}. Figma can't tie a layer's place` }];
  });
  return { ...how, ...(moved ? { moved } : {}), ...(sides ? { fields: Object.fromEntries(fields) } : {}) };
}

/**
 * How large a box is drawn, and how large what it holds would make it: where the two differ, its place makes its size.
 * One in a line of text has no size but what it holds; one in a table is taken out of it to be asked.
 * @param {Page} page @param {string} selector
 * @returns {Promise<Record<"width" | "height", { drawn: number, held: number }>>}
 */
export const sizesOf = (page, selector) =>
  page.locator(selector).first().evaluate((el) => {
    const size = () => [el.getBoundingClientRect().width, el.getBoundingClientRect().height];
    const drawn = size();
    const { style } = /** @type {HTMLElement} */ (el);
    const was = el.getAttribute("style");
    const { display } = getComputedStyle(el);
    const free = { ...(display.startsWith("table-") ? { display: "block" } : {}), width: "fit-content", height: "auto", flex: "none", "align-self": "start", "justify-self": "start", "aspect-ratio": "auto", "min-width": "0", "min-height": "0" };
    const give = (/** @type {Record<string, string>} */ css) => Object.entries(css).forEach(([p, v]) => style.setProperty(p, v, "important"));
    if (display !== "inline") give(free);
    const held = size();
    // Its words break where the width it is drawn at breaks them.
    if (display !== "inline") give({ "box-sizing": "border-box", width: `${drawn[0]}px` });
    held[1] = size()[1];
    if (was === null) el.toggleAttribute("style", false);
    else el.setAttribute("style", was);
    return { width: { drawn: drawn[0], held: held[0] }, height: { drawn: drawn[1], held: held[1] } };
  });

/**
 * Whether a box that hides what runs over its edge hides nothing by that: all it holds ends within it, and it looks the
 * same when it doesn't, round its corners too.
 * @param {Page} page @param {string} selector @returns {Promise<boolean>}
 */
export async function hidesNothing(page, selector) {
  const it = page.locator(selector).first();
  const clip = await it.evaluate((el) => {
    const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(el);
    const all = [words, ...el.querySelectorAll("*")].flatMap((e) => [...e.getClientRects()]);
    const within = all.every((r) => r.left > x - 0.5 && r.top > y - 0.5 && r.right < right + 0.5 && r.bottom < bottom + 0.5);
    return within && x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight ? { x, y, width, height } : undefined;
  });
  if (!clip) return false;
  const was = await page.screenshot({ clip });
  const asItWas = await it.evaluateHandle((el) => {
    const style = el.getAttribute("style");
    /** @type {HTMLElement} */ (el).style.setProperty("overflow", "visible", "important");
    return () => void (style === null ? el.toggleAttribute("style", false) : el.setAttribute("style", style));
  });
  const now = await page.screenshot({ clip }).finally(() => asItWas.evaluate((put) => put()));
  return was.equals(now);
}

/**
 * Marks the elements of what a box holds while it is measured: by what each `is` called it can be said in what order they
 * stand on the page, and those that are the same `one` are taken for one thing.
 * @template T @param {Page} page @param {{ path: string, is: string, one?: string }[]} things @param {() => Promise<T>} measure @returns {Promise<T>}
 */
export async function marked(page, things, measure) {
  if (things.length < 2) return measure();
  const mark = (/** @type {boolean} */ on) =>
    page.evaluate(({ things, on }) => {
      for (const { path, is, one } of things) {
        const e = document.querySelector(path);
        if (on) e?.setAttribute("kit-is", [e.getAttribute("kit-is"), is].filter(Boolean).join(" "));
        else e?.removeAttribute("kit-is");
        if (on && one) e?.setAttribute("kit-one", one);
        else if (!on) e?.removeAttribute("kit-one");
      }
    }, { things, on });
  await mark(true);
  return measure().finally(() => mark(false));
}

/** The nearest element round all of these that has a box, and how wide they are together. @param {Page} page @param {string[]} paths @returns {Promise<{ path: string, width: number }>} */
export const around = (page, paths) =>
  page.evaluate((paths) => {
    const all = paths.flatMap((path) => document.querySelector(path) ?? []);
    let round = all[0].parentElement ?? document.documentElement;
    while (round.parentElement && (getComputedStyle(round).display === "contents" || !all.every((e) => e !== round && round.contains(e)))) round = round.parentElement;
    const steps = [];
    for (let e = round; e.parentElement; e = e.parentElement) steps.unshift(`:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`);
    const boxes = all.map((e) => e.getBoundingClientRect());
    return { path: [":root", ...steps].join(" > "), width: Math.max(...boxes.map((r) => r.right)) - Math.min(...boxes.map((r) => r.left)) };
  }, paths);

/**
 * What stands in a row, in the order of the page. One that has no place there, since it isn't drawn or has no element, stays between
 * those it is between, or else after the one before it.
 * @template {{ i: number, nth?: number }} T @param {T[]} row @returns {T[]}
 */
function asOnPage(row) {
  const there = row.filter((h) => h.nth !== undefined);
  const sorted = [...there].sort((a, b) => Number(a.nth) - Number(b.nth) || a.i - b.i);
  if (sorted.every((h, i) => h === there[i])) return row;
  if (sorted.every((h, i) => h === there[there.length - 1 - i])) return [...row].reverse();
  const after = (/** @type {T | undefined} */ h) => {
    const rest = row.slice(h ? row.indexOf(h) + 1 : 0);
    const next = rest.findIndex((o) => o.nth !== undefined);
    return next < 0 ? rest : rest.slice(0, next);
  };
  return [...after(undefined), ...sorted.flatMap((h) => [h, ...after(h)])];
}

/**
 * What a box holds, in the order of the page: what stands in its row, `nth` from the start, and each layer out of it after
 * the last of them that it covers, as the browser paints them.
 * @template T @param {{ layer: T, paint: number, own: boolean, nth?: number }[]} held @returns {T[]}
 */
export function inOrder(held) {
  const all = held.map((h, i) => ({ ...h, i }));
  const row = asOnPage(all.filter((h) => !h.own));
  const over = (/** @type {{ paint: number, i: number }} */ a, /** @type {{ paint: number, i: number }} */ b) => a.paint - b.paint || a.i - b.i;
  const free = all.filter((h) => h.own).sort(over);
  const after = free.map((h) => row.map((r) => over(h, r) > 0).lastIndexOf(true));
  return [-1, ...row.keys()].flatMap((at) => [...(at < 0 ? [] : [row[at].layer]), ...free.filter((_, i) => after[i] === at).map((h) => h.layer)]);
}
