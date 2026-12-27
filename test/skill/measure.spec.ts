// What the skill measures, on small pages: a layer's values in Figma's words, and the token each comes from.
import { expect, test } from "@playwright/test";
import { openBrowser } from "../../skills/figma-design-system/scripts/browser.mjs";
import { measure, type Measured } from "../../skills/figma-design-system/scripts/measure.mjs";
import type { Variable } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { boxOf, layersOf, type PartMap } from "../../skills/figma-design-system/scripts/parts.mjs";
import { readTokens } from "../../skills/figma-design-system/scripts/read-tokens.mjs";
import { probed, tiesOf } from "../../skills/figma-design-system/scripts/ties.mjs";

let browser: Awaited<ReturnType<typeof openBrowser>>;
let variables: Variable[];
test.beforeAll(async () => {
  browser = await openBrowser();
  ({ variables } = await readTokens(browser, [{ url: page(""), root: ".it" }], dark));
});
test.afterAll(() => browser.close());
test.describe.configure({ mode: "serial" });

const TOKENS = `:root{--ink:#000000;--blue:#000000;--tint:rgb(0 0 0 / 0.05);--paper:#ffffff;--gap:12px;--pad:0.75rem;--round:50%;--two:2ch;--body:14px;--line:22px;
--bold:700;--mono:"JetBrains Mono",monospace;--fast:240ms;--ease:cubic-bezier(0.2,0,0,1);--dash:5 4;--sign:"~ %";--brand:var(--teal);--teal:#0d9488;}
[data-mode="night"]{--ink:#e4e4e4;--paper:#181818;--blue:#e4e4e4;}`;
const dark = { attribute: "data-mode", on: "night" };

/** A page with the tokens, this CSS, and one box. */
const page = (css: string, html = '<div class="it">Words</div>') =>
  `data:text/html,${encodeURIComponent(`<!doctype html><style>${TOKENS} body{font:var(--body)/var(--line) var(--mono);color:var(--ink)} .it{display:inline-flex} ${css}</style>${html}`)}`;
const show = (css: string, how: Partial<Parameters<typeof browser.show>[1]> = {}, html?: string) => browser.show(page(css, html), { root: ".it", dark, ...how });
const sizes = async (css: string, kind: "frame" | "text" | "shape" = "frame") => measure(await show(css), ".it", kind);
const ties = async (css: string, kind: "frame" | "text" | "shape" = "frame", theme: "Light" | "Dark" = "Light") => tiesOf(await show(css, { theme }), ".it", kind, variables, theme);
const tie = (m: Measured, field: string) => m.fields[field];

test("the few tokens a layer takes are found among many without a reading for each of them", async () => {
  const many = Array.from({ length: 1200 }, (_, n) => `--many-${n}:${n % 2 ? `${n}px` : "#123456"};`).join("");
  // The last two are taken from each other: changed by as much, they would leave the sum as it is.
  const css = `:root{${many}} .it{padding:0 var(--many-7) 0 var(--gap);background:var(--many-600);border-radius:calc(var(--many-41) - var(--many-39))}`;
  const { variables: all } = await readTokens(browser, [{ url: page(css), root: ".it" }], dark);
  const p = await show(css);
  await p.evaluate(() => {
    const own = Element.prototype.computedStyleMap;
    const count = Object.assign(window, { readings: 0 });
    Element.prototype.computedStyleMap = function () {
      if (this.matches(".it")) count.readings++;
      return own.call(this);
    };
  });
  const m = await tiesOf(p, ".it", "frame", all, "Light");
  expect([m.fields.paddingRight.tie, m.fields.paddingLeft.tie, m.fills[0].tie]).toEqual(["Size and type/many-7", "Size and type/gap", "Colour light/many-600"]);
  expect(m.fields.cornerRadius).toEqual({ value: 2, plain: expect.stringContaining("worked out from --many-39 and --many-41") });
  expect(await p.evaluate(() => (window as unknown as { readings: number }).readings)).toBeLessThan(200);
});

test("a 1.5px line is 1.5, and the box counts it", async () => {
  const p = await show(".it{border:1.5px solid var(--ink);box-sizing:border-box;padding:3px var(--gap);line-height:20px}");
  const m = await measure(p, ".it", "frame");
  expect(m.fields.strokeWeight.value).toBe(1.5);
  expect((await p.locator(".it").boundingBox())?.height).toBe(29);
});

test("a field's words are never closer than their font's own lines, whatever its line-height says: so every browser sets them", async () => {
  const line = async (css: string, html = '<input class="it" value="Words">') => (await tiesOf(await show(`.it{font:inherit;font-size:10px;${css}}`, {}, html), ".it", "text", variables, "Light")).fields.lineHeight;
  for (const css of ["line-height:1", "line-height:5px", "line-height:calc(var(--line) / 4)", "font-size:20px;line-height:var(--gap)"]) expect(await line(css), css).toEqual({ value: "AUTO", plain: "a field's words are never closer than their font's own lines" });
  expect(await line("line-height:var(--line)")).toEqual({ value: 22, tie: "Size and type/line" });
  expect((await line("line-height:normal")).value).toBe("AUTO");
  // What isn't typed on one line has the lines its CSS gives it.
  for (const html of ['<textarea class="it">Words</textarea>', '<input class="it" type="button" value="Words">', '<button class="it">Words</button>', '<div class="it">Words</div>']) expect((await line("border:0;line-height:5px", html)).value, html).toBe(5);
});

test("a field's line height is its token's, though larger letters would have a higher line of their own", async () => {
  const own = await (await show(".it{font:inherit;font-size:100px;line-height:normal}")).locator(".it").evaluate((el) => el.getBoundingClientRect().height / 100);
  // Its own line is 21 here, and the token's 22. To find the token, each is made larger in turn: the letters' too.
  const m = await tiesOf(await show(`.it{font:inherit;font-size:calc(var(--body) * ${21 / own / 14});line-height:var(--line)}`, {}, '<input class="it" value="Words">'), ".it", "text", variables, "Light");
  expect(m.fields.lineHeight).toEqual({ value: 22, tie: "Size and type/line" });
});

test("a line that isn't drawn has no width", async () => {
  const m = await sizes(".it{border:5px none red;outline:5px none red}");
  expect(Object.keys(m.fields).filter((f) => f.startsWith("stroke"))).toEqual([]);
  expect(m.strokes).toEqual([]);
  expect(m.ring).toBeUndefined();
});

test("a line of no width is no line, on every side or on some", async () => {
  // Many a reset gives every box a solid line of nothing.
  const none = await sizes(".it{border:0 solid red}");
  expect([Object.keys(none.fields).filter((f) => f.startsWith("stroke")), none.strokes]).toEqual([[], []]);
  const under = await sizes(".it{border:0 solid red;border-bottom:2px solid var(--ink)}");
  expect([Object.keys(under.fields).filter((f) => f.startsWith("stroke")), under.strokes]).toEqual([["strokeBottomWeight"], [{ value: { r: 0, g: 0, b: 0, a: 1 }, plain: "border-bottom: 2px solid var(--ink)" }]]);
});

test("a line on one side is that side's", async () => {
  const m = await sizes(".it{border-bottom:1px solid var(--ink)}");
  expect(m.fields.strokeBottomWeight.value).toBe(1);
  expect(m.fields.strokeWeight).toBeUndefined();
});

test("a width and a height are a layer's own only when its CSS sets them", async () => {
  expect((await sizes("")).fields).not.toHaveProperty("width");
  expect((await sizes(".it{width:40px;min-height:24px}")).fields).toMatchObject({ width: { value: 40 }, minHeight: { value: 24 } });
  const wide = (await measure(await show(".it{position:absolute;max-width:calc(100% - 160px)} .in{position:relative;width:500px}", {}, '<div class="in"><div class="it">Words</div></div>'), ".it", "frame")).fields.maxWidth;
  expect(wide).toMatchObject({ value: 340, plain: expect.stringContaining("max-width: calc(100% - 160px)") });
});

test("a widest width that is a share of its place is what that comes to there, and is none where the place alone is meant", async () => {
  const widest = async (css: string, html = '<div class="out"><div class="it">Words</div></div>') => (await measure(await show(css, {}, html), ".it", "frame")).fields.maxWidth?.value;
  expect(await widest(".out{width:500px;padding:0 50px} .it{max-width:50%}")).toBe(250);
  expect(await widest(".out{width:500px} .it{padding:0 20px;max-width:50%}")).toBe(290);
  expect(await widest(".out{display:grid;grid-template-columns:120px 1fr;width:400px} .it{max-width:50%}")).toBe(60);
  expect(await widest(".out{direction:rtl;width:400px} .it{max-width:min(50%, 90px)}")).toBe(90);
  // In a row that shares its room out, no width of its own would tell.
  expect(await widest(".out{display:flex;width:500px} .it{flex:1;max-width:50%}")).toBe(250);
  // Its place may be as wide as it is itself: a width of a share instead of its own would make that another place.
  expect(await widest(".out{display:inline-block} .it{width:280px;max-width:calc(100% - 20px)}")).toBeUndefined();
  expect((await measure(await show(".out{display:inline-block} .it{width:280px;max-width:100%}", {}, '<div class="out"><div class="it">Words</div></div>'), ".it", "frame")).fields.width.value).toBe(280);
  // "Never out of its place" is no width of its own: with one, it could be made no wider in Figma.
  for (const css of [".out{display:inline-block} .it{width:280px;max-width:100%}", ".out{width:500px} .it{width:280px;max-width:80%}", ".out{width:200px} .it{width:280px;max-width:100%}", ".out{width:500px} .it{max-width:100%}", ".out{width:500px} .it{width:100%;max-width:100%}", ".out{width:500px} .it{float:left;max-width:100%}"]) expect(await widest(css), css).toBeUndefined();
  // Where it is what makes it as narrow as it is drawn, it stays.
  expect(await widest(".out{width:90px} .it{max-width:100%;overflow:hidden;white-space:nowrap}", '<div class="out"><div class="it">Words that go on and on</div></div>')).toBe(90);
  // A width in points is the code's own.
  expect(await widest(".it{width:280px;max-width:400px}")).toBe(400);
  // Words in a line have none, whatever their CSS says.
  const { fields } = await sizes(".it{display:inline;width:30px;max-width:20px;min-width:90px;min-height:50px}");
  expect(["width", "maxWidth", "minWidth", "minHeight"].filter((f) => f in fields)).toEqual([]);
});

test("a limit taken from the window is none of a layer's own either, unless it is what makes it as large as it is", async () => {
  const most = ({ fields }: Measured) => [fields.maxWidth?.value, fields.maxHeight?.value];
  expect(most(await sizes(".it{width:280px;max-width:calc(100vw - 2rem);max-height:calc(100dvh - 2rem)}"))).toEqual([undefined, undefined]);
  expect(most(await ties(".it{width:280px;max-width:calc(100vw - 2 * var(--gap));max-inline-size:calc(100svw - 2 * var(--gap))}"))).toEqual([undefined, undefined]);
  // What a library measures there, for what it opens over the page.
  expect(most(await sizes(".it{--available-height:311px;--radix-popper-available-width:640px;max-width:var(--radix-popper-available-width);max-height:var(--available-height, 90vh)}"))).toEqual([undefined, undefined]);
  // Beside one of its own, its own counts.
  expect(most(await sizes(".it{--available-height:600px;width:100px;max-width:min(15rem, 100vw - 2rem);max-height:min(20rem, var(--available-height))}"))).toEqual([240, 320]);
  expect(most(await ties(".it{width:9px;max-width:min(var(--gap), 90vw)}"))).toEqual([12, undefined]);
  // The window here is 700 points high.
  expect(most(await sizes(".it{height:2000px;max-height:50vh}"))).toEqual([undefined, 350]);
  // It is left as it was.
  const p = await show(".it{width:280px}", {}, '<div class="it" style="max-width: 90vw; color: red">Words</div>');
  expect(most(await measure(p, ".it", "frame"))).toEqual([undefined, undefined]);
  expect(await p.locator(".it").getAttribute("style")).toBe("max-width: 90vw; color: red");
});

test("words cut short, a box that hides what runs over, and a row pushed to its end", async () => {
  expect((await sizes(".it{display:block;width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", "text")).fields.textTruncation).toMatchObject({ value: "ENDING", plain: expect.stringContaining("text-overflow: ellipsis") });
  expect((await sizes("", "text")).fields).not.toHaveProperty("textTruncation");
  expect((await sizes(".it{overflow:hidden}")).fields.overflow).toMatchObject({ value: "HIDDEN" });
  // One way said, the browser takes the other from it.
  expect((await sizes(".it{overflow-y:auto}")).fields.overflow).toEqual({ value: "HIDDEN", plain: "overflow-y: auto" });
  expect((await sizes("")).fields).not.toHaveProperty("overflow");
  const p = await show(".row{display:flex} .it{display:flex;margin-inline-start:auto}", {}, '<div class="row"><b>A</b><div class="it">Words</div></div>');
  expect((await measure(p, ".it", "frame")).fields.primaryAxisAlignItems.value).toBe("MAX");
  expect((await sizes(".it{display:flex}")).fields.primaryAxisAlignItems.value).toBe("MIN");
});

test("a tint is a second fill over the first", async () => {
  const m = await ties(".it{background:var(--paper);box-shadow:inset 0 0 0 100vmax var(--tint)}");
  expect(m.fills.map((f) => f.tie)).toEqual(["Colour light/paper", "Colour light/tint"]);
});

test("what a token makes nothing today is tied to it all the same: square corners, no padding, no gap", async () => {
  const own = async (css: string) => {
    const url = `data:text/html,${encodeURIComponent(`<!doctype html><style>:root{--flat:0;--flush:0px;--tight:0rem;--card:var(--flat);--clear:0;--pad:4px} .it{display:flex;font:16px/20px 'Fern Sans';${css}}</style><div class="it"><b>A</b><b>B</b></div>`)}`;
    const { variables: all } = await readTokens(browser, [{ url, root: ".it" }], dark);
    const { fields, shadows = [] } = await tiesOf(await browser.show(url, { root: ".it", dark }), ".it", "frame", all, "Light");
    const said = Object.entries(fields).filter(([f]) => /^(padding|itemSpacing|corner|.*Radius|opacity)/.test(f)).map(([f, { value, tie }]) => [f, value, tie?.replace("Size and type/", "")]);
    return { fields: Object.fromEntries(said.map(([f, ...how]) => [f, how])), shadows };
  };
  expect((await own("border-radius:var(--flat);padding:var(--flush) var(--tight);gap:var(--flat)")).fields).toEqual({
    cornerRadius: [0, "flat"], paddingTop: [0, "flush"], paddingBottom: [0, "flush"], paddingLeft: [0, "tight"], paddingRight: [0, "tight"], itemSpacing: [0, "flat"],
  });
  // By the name the part uses, not the one that is made from; and only where it is.
  expect((await own("border-radius:var(--card) var(--card) 0 0")).fields).toEqual({ topLeftRadius: [0, "card"], topRightRadius: [0, "card"] });
  // A sum isn't the token, and what the code says is nothing by itself stays unsaid.
  expect((await own("border-radius:calc(var(--flush) * 2);padding-left:calc(var(--flush) + var(--tight));padding-right:calc(var(--flush) + 0.5px)")).fields).toEqual({ paddingRight: [0.5, undefined] });
  expect((await own("border-radius:0;padding:0;gap:0")).fields).toEqual({});
  // A bare 0 may be a number as well, and beside others it is only its own.
  expect((await own("opacity:var(--clear)")).fields).toEqual({ opacity: [0, "clear"] });
  const [{ x, y, blur }] = (await own("box-shadow:var(--flat) var(--pad) 8px red")).shadows;
  expect([x.tie, y.tie, blur.plain]).toEqual(["Size and type/flat", "Size and type/pad", "box-shadow: var(--flat) var(--pad) 8px red"]);
});

test("corners of another shape than round are said, where there are any", async () => {
  expect((await sizes(".it{border-radius:8px;corner-shape:scoop}")).notes).toEqual([expect.stringMatching(/^Its corners aren't round \(corner-shape\)/)]);
  expect((await sizes(".it{border-radius:0 0 8px 0;corner-bottom-right-shape:bevel}")).notes).toHaveLength(1);
  for (const css of ["border-radius:8px", "border-radius:8px;corner-shape:round", "corner-shape:squircle", "border-radius:0 8px;corner-top-left-shape:notch"]) expect((await sizes(`.it{${css}}`)).notes, css).toEqual([]);
});

test("a border or a ring written as a shadow is a line, tied to its tokens; one of nothing isn't mentioned", async () => {
  const none = "0 0 0 0 transparent, inset 0 0 0 0 red, 0 0 0 9px transparent";
  const m = await ties(`.it{border:0 solid red;border-radius:6px;box-shadow:${none}, 0 0 0 calc(var(--gap) - 10px) var(--blue), ${none}}`);
  expect([m.strokes.map((s) => s.tie), m.fields.strokeWeight.value, m.fields.strokeAlign.value, m.notes]).toEqual([["Colour light/blue"], 2, "OUTSIDE", []]);
  expect(m.fields.strokeWeight.plain).toContain("--gap");
  const gap = await ties(`.it{box-shadow:0 0 0 2px var(--paper), 0 0 0 var(--gap) var(--ink), 0 4px 8px red}`);
  expect([gap.strokes[0].tie, gap.rings!.map((r) => [r.strokes[0].tie, r.fields.strokeWeight.value, r.fields.offset.value])]).toEqual(["Colour light/paper", [["Colour light/ink", 10, 2]]]);
  // The outer line is a layer, which the box can't hide, so how far its shadow spreads can't be shown.
  expect([gap.shadows!.map((s) => [s.y.value, s.blur.value, s.spread.value]), gap.notes]).toEqual([[[4, 8, -2]], [expect.stringMatching(/^Its shadow reaches 2px further than in the browser: /)]]);
});

test("a layer whose words can't be drawn is named", async () => {
  const p = await show(".it{font-family:Georgia}");
  const map = { key: "note", name: "Note", level: "Atoms", about: "", looks: { Theme: ["Light", "Dark"] }, story: "", root: ".it", props: [], tree: { name: "note", kind: "frame", layers: [{ name: "words", kind: "text", style: "Note" }] } } as const;
  const drawing = layersOf({ page: p, map: map as unknown as PartMap, look: { Theme: "Light" }, variables, styles: new Map(), parts: [] });
  await expect(drawing).rejects.toThrow(/^words can't be drawn\. Georgia comes with a computer/);
});

test("a dark theme turned on by a class", async () => {
  const css = ":root{--ink:#000000} .dark{--ink:#e4e4e4} .it{color:var(--ink);font:16px/20px 'Fern Sans'}";
  const url = `data:text/html,${encodeURIComponent(`<!doctype html><style>${css}</style><div class="it">Words</div>`)}`;
  const own = (await readTokens(browser, [{ url, root: ".it" }], { class: "dark" })).variables;
  for (const [theme, value] of [["Light", 0], ["Dark", 228 / 255]] as const) {
    const m = await tiesOf(await browser.show(url, { root: ".it", dark: { class: "dark" }, theme }), ".it", "text", own, theme);
    expect(m.fills).toMatchObject([{ tie: `Colour ${theme.toLowerCase()}/ink`, value: { r: value } }]);
  }
});

test("the keyboard's ring is a layer of its own", async () => {
  const p = await show(".it:focus-visible{outline:2px solid var(--blue);outline-offset:3px}", { force: [{ selector: ".it", states: ["focus-visible"] }] });
  const m = await tiesOf(p, ".it", "frame", variables, "Light");
  expect(m.ring).toMatchObject({ fields: { strokeWeight: { value: 2 }, offset: { value: 3 } }, strokes: [{ tie: "Colour light/blue" }] });
});

test("the pointer over a part, without a pointer", async () => {
  const p = await show(".it:hover{color:var(--teal);text-decoration:underline;text-underline-offset:4px}", { force: [{ selector: ".it", states: ["hover"] }] });
  const m = await tiesOf(p, ".it", "text", variables, "Light");
  expect(m.fills[0].tie).toBe("Colour light/teal");
  expect(m.fields).toMatchObject({ textDecoration: { value: "UNDERLINE" }, textDecorationOffset: { value: 4 }, textDecorationThickness: { value: 1 } });
});

test("the pointer is on what can be pressed in a part, as the keyboard is, and so on all that is round that", async () => {
  const html = '<div class="it"><b class="row"><button>Open</button></b><a href="#">Else</a></div>';
  const tied = async (states: string[], css: string, at: string) => (await tiesOf(await show(`button,a{font:inherit;color:var(--ink)} ${css}{color:var(--teal)}`, { force: [{ selector: ".it", states }] }, html), at, "text", variables, "Light")).fills[0].tie;
  for (const state of ["hover", "active"]) {
    expect(await tied([state], `.it:${state} .row:${state} button:${state}`, ".it button"), state).toBe("Colour light/teal");
    expect(await tied([state], `a:${state}`, ".it a"), state).toBe("Colour light/ink");
  }
  // With the keyboard on it as well, and not where the pointer isn't.
  expect(await tied(["hover", "focus-visible"], ".it:hover:focus-within button:hover:focus-visible", ".it button")).toBe("Colour light/teal");
  expect(await tied(["focus-visible"], "button:hover", ".it button")).toBe("Colour light/ink");
  // What a part is by itself stays its own.
  expect(await tied(["hover", "disabled"], ".it:disabled button:not(:disabled)", ".it button")).toBe("Colour light/teal");
});

test("a state stays for every layer measured, not only the first", async () => {
  const p = await show(".it:hover{color:var(--teal)}", { force: [{ selector: ".it", states: ["hover"] }] }, '<div class="it"><b>Words</b></div>');
  for (const at of [".it", ".it b", ".it"]) expect((await tiesOf(p, at, "text", variables, "Light")).fills[0].tie).toBe("Colour light/teal");
});

test("a token is found through inherit, currentColor and a sum that changes nothing", async () => {
  const m = await ties(".it{border:1px solid currentColor;gap:calc(var(--gap) * 1);background:inherit} body{background:var(--paper)}");
  expect(m.strokes[0].tie).toBe("Colour light/ink");
  expect(tie(m, "itemSpacing").tie).toBe("Size and type/gap");
  expect(m.fills[0].tie).toBe("Colour light/paper");
});

test("a token written in capitals, or with a power of ten, is found as any other, and unties nothing beside it", async () => {
  const url = page(":root{--wide:8PX;--tall:1E1px;--more:+.6e1PX;--half:5e1%;--clear:4e-1} .it{padding:var(--wide) var(--more) var(--tall) var(--gap);width:200px;border-radius:var(--half);opacity:var(--clear)}");
  const own = (await readTokens(browser, [{ url, root: ".it" }], dark)).variables;
  const { fields } = await tiesOf(await browser.show(url, { root: ".it", dark }), ".it", "frame", own, "Light");
  const said = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "opacity"].map((f) => [fields[f].value, fields[f].tie]);
  expect(said).toEqual([[8, "Size and type/wide"], [6, "Size and type/more"], [10, "Size and type/tall"], [12, "Size and type/gap"], [0.4, "Size and type/clear"]]);
});

test("two colours of one value are told apart", async () => {
  const m = await ties(".it{border:1px solid var(--blue);background:var(--ink)}");
  expect([m.strokes[0].tie, m.fills[0].tie]).toEqual(["Colour light/blue", "Colour light/ink"]);
});

test("in the dark, a value is tied to the dark collection and holds its value", async () => {
  const m = await ties(".it{background:var(--paper)}", "frame", "Dark");
  expect(m.fills[0]).toEqual({ value: { r: 24 / 255, g: 24 / 255, b: 24 / 255, a: 1 }, tie: "Colour dark/paper" });
});

test("text: its font, size, line, weight and colour", async () => {
  const m = await ties(".it{font-weight:var(--bold)}", "text");
  expect(m.fields).toEqual({
    fontFamily: { value: "JetBrains Mono", tie: "Size and type/mono" },
    fontSize: { value: 14, tie: "Size and type/body" },
    lineHeight: { value: 22, tie: "Size and type/line" },
    fontWeight: { value: 700, tie: "Size and type/bold" },
  });
  expect(m.fills).toEqual([{ value: { r: 0, g: 0, b: 0, a: 1 }, tie: "Colour light/ink" }]);
});

test("a line height the CSS doesn't set is Figma's own, and an inline part is as tall as its words", async () => {
  const p = await show(".it{display:inline;line-height:normal;font-family:'Fern Sans'}");
  expect((await tiesOf(p, ".it", "text", variables, "Light")).fields.lineHeight).toEqual({ value: "AUTO", plain: "line-height: normal" });
  expect((await boxOf(p, ".it")).height).toBeGreaterThan(10);
  expect((await tiesOf(p, ".it", "frame", variables, "Light")).over).toBeUndefined();
});

test("a round corner is tied", async () => {
  expect(tie(await ties(".it{border-radius:var(--round);width:12px;height:12px}"), "cornerRadius")).toEqual({ value: 9999, tie: "Size and type/round" });
});

test("a link is tied to the name the part uses, not to what it links to", async () => {
  expect((await ties(".it{background:var(--brand)}")).fills[0].tie).toBe("Colour light/brand");
  expect((await ties(".it{background:var(--teal)}")).fills[0].tie).toBe("Colour light/teal");
});

test("a value no single token holds is plain, and names what it comes from", async () => {
  const m = await ties(".it{gap:calc(var(--gap) + var(--pad));padding:calc(var(--gap) * 2) 3px}");
  expect(tie(m, "itemSpacing")).toEqual({ value: 24, plain: expect.stringMatching(/--gap and --pad.*gap: calc\(var\(--gap\) \+ var\(--pad\)\)/) });
  expect(tie(m, "paddingTop")).toEqual({ value: 24, plain: expect.stringContaining("--gap") });
  expect(tie(m, "paddingLeft")).toEqual({ value: 3, plain: expect.stringContaining("padding: calc(var(--gap) * 2) 3px") });
});

test("a drawing: its size, its lines as thick as they are shown, and its markup", async () => {
  const p = await show(".it{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2}", {}, '<svg class="it" viewBox="0 0 24 24"><path d="M0 0L24 24"/></svg>');
  const m = await tiesOf(p, ".it", "shape", variables, "Light");
  expect(m.fields).toMatchObject({ width: { value: 12 }, height: { value: 12 }, strokeWeight: { value: 1, plain: expect.stringContaining("24") } });
  expect(m.fills).toEqual([]);
  expect(m.strokes[0].tie).toBe("Colour light/ink");
  expect(m.path).toContain('viewBox="0 0 24 24"');
  expect(m.path).toContain('d="M0 0L24 24"');
});

test("every token is changed in turn, or named among those that can't be", async () => {
  const p = await show("");
  const { changed, unchanged } = await probed(p, variables);
  expect([...changed, ...unchanged].sort()).toEqual([...new Set(variables.map((v) => v.css))].sort());
  expect(unchanged).toEqual([]);
});

test("the page is left as it was", async () => {
  const p = await show(".it{background:var(--paper);gap:var(--gap)}");
  await p.evaluate(() => document.documentElement.style.setProperty("--gap", "9px"));
  const state = () => p.evaluate(() => [document.documentElement.getAttribute("style"), document.querySelector(".it")?.getAttribute("style"), getComputedStyle(document.querySelector(".it")!).columnGap]);
  const before = await state();
  await tiesOf(p, ".it", "frame", variables, "Light");
  expect(await state()).toEqual(before);
});

test("the keyboard is on what can have it: a field's input has the ring, and what is round it knows", async () => {
  const css = ".it:focus-within{color:var(--teal)} input:focus-visible{outline:2px solid var(--blue);outline-offset:3px}";
  const p = await show(css, { force: [{ selector: ".it", states: ["focus-visible"] }] }, '<label class="it">Words<input value="More"></label>');
  expect((await tiesOf(p, ".it", "frame", variables, "Light")).ring).toBeUndefined();
  expect((await tiesOf(p, ".it input", "frame", variables, "Light")).ring).toMatchObject({ fields: { strokeWeight: { value: 2 }, offset: { value: 3 } }, strokes: [{ tie: "Colour light/blue" }] });
  expect((await tiesOf(p, ".it", "text", variables, "Light")).fills[0].tie).toBe("Colour light/teal");
});

test("what has the keyboard has :focus too, as in a browser: a ring its reset takes off there isn't drawn", async () => {
  const css = ".it:focus{outline:none} .it:focus-visible{box-shadow:0 0 0 3px var(--blue)}";
  const p = await show(css, { force: [{ selector: ".it", states: ["focus-visible"] }] }, '<button class="it">Words</button>');
  expect(await p.evaluate(() => getComputedStyle(document.querySelector(".it")!).outlineStyle)).toBe("none");
  expect((await tiesOf(p, ".it", "frame", variables, "Light")).ring).toBeUndefined();
});

test("words cut short after some lines say after how many", async () => {
  const m = await sizes(".it{display:-webkit-box;width:80px;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2}", "text");
  expect(m.fields).toMatchObject({ textTruncation: { value: "ENDING" }, maxLines: { value: 2, plain: "-webkit-line-clamp: 2" } });
});

test("the keyboard's ring is as round as the browser draws it: by the box's corner, its distance and its line", async () => {
  const ring = async (css: string) => {
    const { cornerRadius, topLeftRadius, topRightRadius } = (await sizes(`.it{outline:2px solid red;outline-offset:3px;${css}}`)).ring!.fields;
    return [cornerRadius, topLeftRadius, topRightRadius].map((v) => v?.value);
  };
  expect(await ring("border-radius:8px")).toEqual([13, undefined, undefined]);
  expect(await ring("border-radius:8px 0 0 8px")).toEqual([undefined, 13, 0]);
  expect(await ring("border-radius:50%;width:20px;height:20px")).toEqual([9999, undefined, undefined]);
  expect(await ring("")).toEqual([undefined, undefined, undefined]);
  expect((await sizes(".it{outline:2px dashed red}")).notes).toEqual([expect.stringMatching(/isn't solid/)]);
});

test("a space between letters given as a share of their size is that many pixels", async () => {
  expect((await sizes(".it{font-size:20px;letter-spacing:10%}", "text")).fields.letterSpacing).toEqual({ value: 2, plain: "letter-spacing: 10%" });
});

test("words that start at the right, and a row set to the right, stand there", async () => {
  expect((await sizes(".it{direction:rtl}", "text")).fields.textAlignHorizontal?.value).toBe("RIGHT");
  expect((await sizes(".it{display:flex;justify-content:right}")).fields.primaryAxisAlignItems.value).toBe("MAX");
});

test("half of a box that isn't square is an oval, which Figma's corners can't draw", async () => {
  expect((await sizes(".it{width:80px;height:20px;border-radius:50%}")).notes).toEqual([expect.stringMatching(/oval/)]);
  expect((await sizes(".it{width:20px;height:20px;border-radius:50%}")).notes).toEqual([]);
});

test("a value is tied to the token the part names, also when that one is made from another", async () => {
  const url = page(":root{--radius-md:calc(var(--gap) - 4px);--ink-soft:color-mix(in srgb,var(--ink),white 50%)} .it{border-radius:var(--radius-md);background:var(--ink-soft);padding:calc(var(--radius-md) + var(--gap))}");
  const own = (await readTokens(browser, [{ url, root: ".it" }], dark)).variables;
  const m = await tiesOf(await browser.show(url, { root: ".it", dark }), ".it", "frame", own, "Light");
  expect([m.fields.cornerRadius.tie, m.fills[0].tie]).toEqual(["Size and type/radius-md", "Colour light/ink-soft"]);
  // A sum of the two is neither's.
  expect(m.fields.paddingLeft).toEqual({ value: 20, plain: expect.stringMatching(/^worked out from/) });
});

test("a box that gives way where there is little room keeps the token of its width, in whatever unit that is", async () => {
  // Six boxes and their gaps take 256 pixels. There is room for a few more, but not for three rem more in each.
  for (const [control, space] of [["36px", "8px"], ["2.25rem", "0.5rem"]]) {
    const url = page(
      `:root{--control:${control};--space:${space}} .row{display:flex;gap:var(--space);width:280px} .it{box-sizing:border-box;width:var(--control);min-width:0;height:var(--control);font:inherit}`,
      `<div class="row">${'<input class="it">'.repeat(6)}</div>`,
    );
    const own = (await readTokens(browser, [{ url, root: ".it" }], dark)).variables;
    const m = await tiesOf(await browser.show(url, { root: ".it", dark }), ".it", "frame", own, "Light");
    expect(m.fields.width, control).toEqual({ value: 36, tie: "Size and type/control" });
  }
});

test("a sum that comes to a token's own value today isn't the token's", async () => {
  // With --gap at 20px it would be 4.
  const m = await ties(".it{padding:calc(24px - var(--gap));gap:calc(var(--gap) / 2 + 6px)}");
  for (const field of ["paddingLeft", "itemSpacing"]) expect(tie(m, field)).toEqual({ value: 12, plain: expect.stringMatching(/^worked out from --gap/) });
});
