// The small kit with layers of a test's own in both looks of its Label, and what those are made of.
import type { Kit, Layer } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { smallKit } from "../../test/skill/small-kit.ts";

export const red = { value: { r: 1, g: 0, b: 0, a: 1 }, plain: "red" };
export const blue = { value: { r: 0, g: 0, b: 1, a: 1 }, plain: "blue" };
export const plain = <T>(value: T) => ({ value, plain: "its CSS" });

/** Words that the Label's property sets. */
export const words: Layer = { name: "words", kind: "text", fields: {}, prop: "Words", words: "New", style: "style/Body", fills: [red] };
export const box = (name: string, width = 8): Layer => ({ name, kind: "frame", fields: { width: plain(width), height: plain(8) }, fills: [red] });
/** The keyboard's ring, as far outside its part as `x` and `y`. */
export const ring = (line: Layer["fields"][string], x: number, y = x): Layer => ({ name: "ring", kind: "frame", place: "outside", strokes: [red], fields: { strokeWeight: line, insetX: plain(x), insetY: plain(y) } });

export function withIn(layers: Layer[], change: (k: Kit) => void = () => {}): Kit {
  const k = smallKit();
  for (const v of k.components[0].variants) v.tree.layers = structuredClone(layers);
  change(k);
  return k;
}
