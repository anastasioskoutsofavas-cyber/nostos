// Kits made at random, each the last one with some of it changed, as a project's code changes from day to day. They have
// a little of everything a kit can have. The same number gives the same kits every time.
import type { Component, Kit, Layer, Look, Rgba, Shadow, TextStyle, Theme, Value, Variable } from "../../skills/figma-design-system/scripts/kit-format.mjs";

const COLOURS = ["ink", "paper", "brand", "line"] as const;
const SIZES = ["space/1", "space/2", "radius/1", "line/1", "size/1", "see/1", "text/1", "weight/1", "font/1"] as const;
const PALETTE: Rgba[] = [[0, 0, 0, 1], [1, 1, 1, 1], [0.8, 0, 0, 1], [0, 0.4, 0.8, 1], [0, 0.4, 0.8, 0.5]].map(([r, g, b, a]) => ({ r, g, b, a }));
const ICONS = ['<path d="M4 4h16v16z"></path>', '<g opacity="0.5"><path d="M0 0h9v9z"></path></g><path d="M4 4h8v8z"></path>', '<path d="M2 2h20v20z"></path><path d="M0 0h4v4z"></path>'];

type Field = Value<number | string>;
const plain = <T>(value: T): Value<T> => ({ value, plain: "its CSS" });

/** The kits of a number: each call gives the next. `much` is how much of a kit changes from one to the next, from 0 to 1. */
export function kits(seed: number, much = 0.2): () => Kit {
  let state = Math.imul(seed + 1, 2654435761);
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** What was decided, by what it was about: it stays from kit to kit until it is thrown again. */
  const thrown = new Map<string, number>();
  const roll = (about: string) => {
    if (!thrown.has(about)) thrown.set(about, random());
    return thrown.get(about)!;
  };
  const one = <T>(about: string, list: readonly T[]): T => list[Math.floor(roll(about) * list.length)];
  const maybe = (about: string, often = 0.5) => roll(about) < often;

  const build = (): Kit => {
    const variables: Variable[] = [];
    const add = (collection: Variable["collection"], base: string, type: Variable["type"], value: Variable["value"], scopes: string[]) => variables.push({
      key: `${collection}/${base}`, collection, name: maybe(`${base} name`, 0.8) ? base : `${base}-new`, type, value, css: maybe(`${base} css`, 0.8) ? `--${base.replace("/", "-")}` : null,
      code: JSON.stringify(value), from: base, about: one(`${base} about`, ["", "For all.", "For some,\nand only there."]), scopes,
    });
    for (const theme of ["light", "dark"] as const) for (const [i, name] of COLOURS.entries()) {
      const to = i && maybe(`${theme} ${name} linked`, 0.3) ? COLOURS[Math.floor(roll(`${theme} ${name} to`) * i)] : null;
      add(`Colour ${theme}`, `color/${name}`, "COLOR", to ? { link: `Colour ${theme}/color/${to}` } : one(`${theme} ${name}`, PALETTE), one(`${name} scopes`, [["ALL_FILLS"], ["FRAME_FILL", "STROKE_COLOR"], ["ALL_SCOPES"]]));
    }
    const NUMBERS: Record<string, number[]> = { "space/1": [4, 6], "space/2": [8, 12], "radius/1": [2, 6], "line/1": [1, 2], "size/1": [40, 64], "see/1": [50, 80], "text/1": [14, 16], "weight/1": [400, 700] };
    for (const base of SIZES) {
      if (!maybe(`${base} there`, 0.85)) continue;
      if (base === "font/1") add("Size and type", base, "STRING", one(base, ["Inter", "JetBrains Mono"]), ["FONT_FAMILY"]);
      else if (maybe(`${base} is a number`, 0.85)) add("Size and type", base, "FLOAT", one(base, NUMBERS[base]), one(`${base} scopes`, [["ALL_SCOPES"], ["GAP", "WIDTH_HEIGHT"]]));
      else if (maybe(`${base} is words`)) add("Size and type", base, "STRING", one(`${base} words`, ["some", "none"]), []);
      else add("Size and type", base, "COLOR", one(`${base} colour`, PALETTE), []);
    }

    const number = (key: string) => variables.find((v) => v.key === `Size and type/${key}` && v.type === "FLOAT")?.value as number | undefined;
    /** A size, tied to its token where that is there and is a number. */
    const size = (about: string, token: string, list: readonly number[], often = 0.5): Field => {
      const value = number(token);
      return value !== undefined && maybe(`${about} tied`, often) ? { value: token === "see/1" ? value / 100 : value, tie: `Size and type/${token}` } : plain(one(about, list));
    };
    const colour = (about: string, theme: Theme): Value<Rgba> => (maybe(`${about} tied`, 0.7) ? { value: PALETTE[0], tie: `Colour ${theme.toLowerCase()}/color/${one(`${about} token`, COLOURS)}` } : plain(one(about, PALETTE)));
    const some = (fields: Record<string, Field | false>) => Object.fromEntries(Object.entries(fields).filter((e): e is [string, Field] => e[1] !== false));

    const family = variables.find((v) => v.key === "Size and type/font/1")?.value as string | undefined;
    const style = (name: string): TextStyle => {
      const line = maybe(`${name} underlined`, 0.4);
      const weight = number("weight/1");
      return { key: `style/${name}`, name: maybe(`${name} name`, 0.8) ? name : `${name}, new`, fields: {
        fontFamily: family && maybe(`${name} family tied`) ? { value: family, tie: "Size and type/font/1" } : plain(one(`${name} family`, ["Inter", "JetBrains Mono"])),
        fontWeight: weight && maybe(`${name} weight tied`) ? { value: weight, tie: "Size and type/weight/1" } : plain(one(`${name} weight`, [400, 700])),
        fontSize: size(`${name} size`, "text/1", [12, 18]),
        lineHeight: maybe(`${name} auto`, 0.3) ? plain("AUTO") : size(`${name} line`, "text/1", [18, 24], 0.3),
        ...some({
          letterSpacing: maybe(`${name} spaced`, 0.4) && plain(one(`${name} spacing`, [0.5, -0.2])),
          textCase: maybe(`${name} cased`, 0.3) && plain("UPPER"),
          textDecoration: line && plain("UNDERLINE"),
          textDecorationOffset: line && maybe(`${name} offset there`) && plain(one(`${name} offset`, [2, 4])),
          textDecorationThickness: line && maybe(`${name} thick there`) && plain(one(`${name} thick`, [1, 2])),
        }),
      } };
    };
    const textStyles = [style("Body"), ...(maybe("a second style", 0.8) ? [style("Title")] : [])];
    const styleOf = (about: string) => one(about, textStyles).key;

    const paint = (about: string, theme: Theme): Pick<Layer, "fills" | "strokes" | "shadows"> => {
      const shadow = (): Shadow => ({ x: plain(0) as Value<number>, y: size(`${about} shadow y`, "line/1", [1, 2]) as Value<number>, blur: plain(one(`${about} blur`, [2, 6])), spread: size(`${about} spread`, "line/1", [0, 1]) as Value<number>, colour: colour(`${about} shadow`, theme), ...(maybe(`${about} shadow inside`, 0.3) ? { inside: true } : {}) });
      return {
        fills: maybe(`${about} filled`, 0.6) ? [colour(`${about} fill`, theme), ...(maybe(`${about} run`, 0.2) ? [{ across: one(`${about} way`, [1, 0]), down: one(`${about} way`, [0, 1]), start: 0, stops: [{ at: 0, ...colour(`${about} from`, theme) }, { at: 1, ...colour(`${about} to`, theme) }] }] : [])] : [],
        strokes: maybe(`${about} lined`, 0.4) ? [colour(`${about} line`, theme)] : [],
        shadows: maybe(`${about} shaded`, 0.3) ? [shadow()] : [],
      };
    };
    const shape = (about: string, lined: boolean) => some({
      ...(lined ? maybe(`${about} sides`, 0.3) ? { strokeTopWeight: size(`${about} top line`, "line/1", [1, 3]), strokeBottomWeight: maybe(`${about} bottom line there`) && plain(1) } : { strokeWeight: size(`${about} line width`, "line/1", [1, 3]) } : {}),
      ...(lined ? { strokeAlign: maybe(`${about} line outside`, 0.3) && plain("OUTSIDE") } : {}),
      ...(maybe(`${about} corners apart`, 0.2) ? { topLeftRadius: size(`${about} one corner`, "radius/1", [3, 9]) } : { cornerRadius: maybe(`${about} round`) && size(`${about} radius`, "radius/1", [4, 8]) }),
      cornerSmoothing: maybe(`${about} smooth`, 0.2) && plain(0.6),
      opacity: maybe(`${about} seen through`, 0.3) && size(`${about} opacity`, "see/1", [0.4, 0.9]),
    });
    const row = (about: string) => some({
      layoutMode: maybe(`${about} down`, 0.4) && plain("VERTICAL"),
      primaryAxisAlignItems: maybe(`${about} along there`, 0.4) && plain(one(`${about} along`, ["CENTER", "MAX", "SPACE_BETWEEN"])),
      counterAxisAlignItems: maybe(`${about} across there`, 0.5) && plain(one(`${about} across`, ["CENTER", "MAX"])),
      overflow: maybe(`${about} cut`, 0.2) && plain("HIDDEN"),
      paddingLeft: maybe(`${about} left there`) && size(`${about} left`, "space/1", [3, 5]),
      paddingRight: maybe(`${about} right there`) && size(`${about} right`, "space/1", [3, 5]),
      paddingTop: maybe(`${about} top there`) && size(`${about} top`, "space/2", [3, 5]),
      paddingBottom: maybe(`${about} bottom there`) && size(`${about} bottom`, "space/2", [3, 5]),
      itemSpacing: maybe(`${about} gap there`) && size(`${about} gap`, "space/1", [2, 7]),
      width: maybe(`${about} wide there`, 0.3) && size(`${about} wide`, "size/1", [90, 120]),
      height: maybe(`${about} high there`, 0.3) && size(`${about} high`, "size/1", [50, 70]),
      minWidth: maybe(`${about} least there`, 0.2) && plain(one(`${about} least`, [20, 30])),
      maxWidth: maybe(`${about} most there`, 0.2) && plain(one(`${about} most`, [200, 300])),
    });
    /** Where a layer stands that is out of its row. */
    const own = (about: string) => some({
      ...(maybe(`${about} in the middle`, 0.25) ? { middleX: plain(one(`${about} middle x`, [0, 3])) } : maybe(`${about} to the right`) ? { right: plain(one(`${about} right side`, [-2, 4])) } : { left: plain(one(`${about} left side`, [1, 6])), right: maybe(`${about} both sides`, 0.3) && plain(5) }),
      ...(maybe(`${about} to the bottom`) ? { bottom: plain(one(`${about} bottom side`, [0, 3])) } : { top: plain(one(`${about} top side`, [-3, 2])) }),
    });

    const word = maybe("the words' property", 0.8) ? "Words" : "Label";
    const starts = one("label starts with", ["New", "Newer"]);
    const content = maybe("the slot's property", 0.8) ? "Content" : "Inside";
    const states = ["Rest", ...(maybe("a hover look", 0.6) ? ["Hover"] : []), ...(maybe("a focus look", 0.6) ? ["Focus"] : [])];
    const sized = maybe("looks have sizes", 0.3);
    const looks = (theme: Theme): Look[] => states.map((State) => ({ Theme: theme, State, ...(sized ? { Size: "Small" } : {}) }));

    const text = (name: string, about: string, theme: Theme, reached?: string): Layer => {
      const cut = maybe(`${about} cut short`, 0.2);
      return { name, kind: "text", style: styleOf(`${about} style`), ...(reached ? { prop: reached, words: starts } : { words: one(`${about} words`, ["Off", "Not now", "Two\nlines"]) }), fills: [colour(about, theme)], fields: some({
        opacity: maybe(`${about} faint`, 0.2) && size(`${about} opacity`, "see/1", [0.4, 0.9]),
        textDecoration: !reached && maybe(`${about} underlined`, 0.2) && plain("UNDERLINE"),
        textTruncation: cut && plain("ENDING"), maxLines: cut && plain(one(`${about} lines`, [1, 2])), width: cut && plain(60),
        textAlignHorizontal: maybe(`${about} centred`, 0.2) && plain("CENTER"),
      }) };
    };
    const icon = (name: string, about: string, theme: Theme): Layer => {
      const lined = maybe(`${about} lined`);
      const wide = one(about, [16, 20]);
      return { name, kind: "shape", path: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${wide}">${one(`${about} drawing`, ICONS)}</svg>`, fills: lined ? [] : [colour(`${about} fill`, theme)], strokes: lined ? [colour(`${about} line`, theme)] : [], fields: some({ width: plain(wide), height: plain(wide), strokeWeight: lined && size(`${about} width`, "line/1", [1, 2]) }) };
    };
    const box = (name: string, about: string, theme: Theme, layers: Layer[]): Layer => {
      const painted = paint(about, theme);
      // With nothing in it, a box is as large as its CSS makes it, and that is given.
      const empty: Layer["fields"] = layers.length ? {} : { width: plain(one(`${about} empty wide`, [30, 40])), height: plain(one(`${about} empty high`, [10, 20])) };
      return { name, kind: "frame", ...painted, layers, fields: { ...empty, ...row(about), ...shape(about, painted.strokes!.length > 0) } };
    };
    const ring = (about: string, theme: Theme): Layer => ({ name: "ring", kind: "frame", place: "outside", strokes: [colour(about, theme)], fields: some({ strokeWeight: size(`${about} width`, "line/1", [2, 3]), insetX: plain(one(`${about} away`, [2, 4])), insetY: plain(one(`${about} above`, [2, 4])), cornerRadius: maybe(`${about} round`) && size(`${about} radius`, "radius/1", [4, 8]) }) });
    const dot = (about: string, theme: Theme): Layer => ({ name: "dot", kind: "frame", place: "own", fills: [colour(about, theme)], fields: { ...own(about), ...(own(about).left && own(about).right ? {} : { width: plain(one(`${about} wide`, [6, 8])) }), height: plain(6) } });
    const over = (about: string, theme: Theme): Layer => ({ name: "over", kind: "frame", place: "own", fills: [colour(about, theme)], fields: { middleX: plain(0), middleY: plain(0), width: size(`${about} wide`, "space/2", [5, 9]), height: plain(5) } });

    /** A layer of a look, that the code may show in others only. In its row, a box or a text may fill that. */
    const held = (about: string, layer: Layer): Layer => {
      const { kind, place = "row", fields } = layer;
      const fills = (kind === "frame" || kind === "text") && place === "row" && !fields.width && maybe(`${about} fills`, 0.25);
      return { ...layer, ...(maybe(`${about} hidden`, 0.12) ? { hidden: true } : {}), ...(fills ? { fields: { ...fields, layoutSizingHorizontal: plain("FILL") } } : {}) };
    };

    const themes: Theme[] = ["Light", "Dark"];
    const shuffled = (about: string, layers: Layer[]) => (maybe(`${about} turned round`, 0.25) ? [...layers].reverse() : layers);
    const label = (look: Look): Layer => {
      const [theme, about] = [look.Theme as Theme, `label ${look.State}`];
      return box("label", about, theme, shuffled(about, [
        text("words", `${about} words`, theme, maybe("the words are a property", 0.85) ? word : undefined),
        ...(maybe(`${about} has an icon`) ? [icon("icon", `${about} icon`, theme)] : []),
        ...(maybe(`${about} has a dot`, 0.4) ? [dot(`${about} dot`, theme)] : []),
        ...(maybe(`${about} has one over`, 0.3) ? [over(`${about} over`, theme)] : []),
        ...(look.State === "Focus" || maybe(`${about} has a ring`, 0.3) ? [ring(`${about} ring`, theme)] : []),
      ].map((l) => held(`${about} ${l.name}`, l))));
    };
    const words = maybe("the words are a property", 0.85);
    const copy = (name: string, about: string, theme: Theme): Layer => ({ name, kind: "copy", of: "label", look: looks(theme)[Math.floor(roll(`${about} look`) * states.length)], fields: some({ layoutSizingHorizontal: maybe(`${about} fills`, 0.3) && plain("FILL") }), ...(words && maybe(`${about} says`, 0.7) ? { set: { [word]: one(`${about} words`, ["One", "Two"]) } } : {}) });
    const thing = (about: string, theme: Theme): Layer => held(about, ({ text: () => text("thing", about, theme), icon: () => icon("thing", about, theme), copy: () => copy("thing", about, theme), box: () => box("thing", about, theme, []), group: () => box("thing", about, theme, [held(`${about} inside`, text("inside", `${about} inside`, theme))]) })[one(`${about} is`, ["text", "icon", "copy", "box", "group"] as const)]());
    /** A copy that the code may take out of its row. */
    const loose = (about: string, layer: Layer): Layer => (layer.kind === "copy" && maybe(`${about} out of its row`, 0.2) ? { ...layer, place: "own", fields: own(about) } : layer);
    const card = (theme: Theme): Layer => box("card", "card", theme, shuffled("card", [
      loose("card label", held("card label", copy("label", "card label", theme))),
      loose("card thing", thing("card thing", theme)),
      { name: "content", kind: "slot", prop: content, fields: row("card content"), ...(maybe("the slot starts with something") ? { layers: [text("first", "card first", theme), ...(maybe("and a copy") ? [copy("second", "card second", theme)] : [])] } : {}) },
      ...(maybe("card has a dot", 0.3) ? [dot("card dot", theme)] : []),
    ]));
    const cards = (about: string, theme: Theme) => ({ name: "card", kind: "copy" as const, of: "card", look: { Theme: theme }, fields: {}, ...(maybe(`${about} is filled`, 0.7) ? { slots: { [content]: shuffled(about, [text("own", `${about} own`, theme), ...(maybe(`${about} has a link`) ? [copy("link", `${about} link`, theme)] : [])]) } } : {}) });

    const about = (name: string) => one(`${name} about`, [`A ${name}.`, `One more ${name}, for you.`]);
    const variant = (look: Look, tree: Layer) => ({ look, size: { width: 60, height: 24 }, texts: 1, picture: "one.png", tree });
    const components: Component[] = [
      { key: "label", name: maybe("label name", 0.85) ? "Label" : "Tag", level: "Atoms", about: about("label"), story: "atoms-label--plain", props: words ? [{ name: word, kind: "TEXT", default: starts }] : [], variants: themes.flatMap((t) => looks(t).map((look) => variant(look, label(look)))) },
      { key: "card", name: "Card", level: one("card level", ["Molecules", "Organisms"]), about: about("card"), story: "molecules-card--plain", props: [{ name: content, kind: "SLOT", offers: maybe("the slot offers") ? ["label"] : [] }], variants: themes.map((Theme) => variant({ Theme }, card(Theme))) },
      ...(maybe("a page", 0.8) ? [{ key: "page", name: "Page", level: "Organisms" as const, about: about("page"), story: "organisms-page--plain", props: [], variants: themes.map((Theme) => variant({ Theme }, box("page", "page", Theme, [cards("page card", Theme), thing("page thing", Theme)]))) }] : []),
    ];
    return {
      format: 3, themes, project: "random", version: "1.0.0", commit: Math.round(random() * 1e9).toString(16), chosenFonts: [], skipped: [],
      ground: { paper: "color/paper", ink: "color/ink" }, variables, textStyles, components,
      examples: [
        { key: "example/one", name: "One", theme: one("one theme", themes), tree: { ...copy("label", "one", one("one theme", themes)), fields: {} } },
        ...(maybe("a second example") ? [{ key: "example/two", name: "Two", theme: "Light" as const, tree: cards("two", "Light") }] : []),
      ],
    };
  };

  let first = true;
  return () => {
    if (!first) for (const about of [...thrown.keys()]) if (random() < much) thrown.delete(about);
    first = false;
    return build();
  };
}
