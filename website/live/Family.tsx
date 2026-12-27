import { useRef, type CSSProperties } from "react";
import { Button } from "../../starter/src/button/Button";
import { Tabs } from "../../starter/src/tabs/Tabs";
import { changed, curves, linesFor, themes, valueOf } from "./look.ts";
import { useOver } from "./over.ts";
import { useReach } from "./reach.ts";
import { Script } from "./Stage.tsx";
import { useLook } from "./wear.ts";

/** Tokens that belong together, each with its variable in Figma, if it has one. */
export type Named = { slug: string; name: string; about: string; tokens: { css: string; figma?: { name: string; values: string[] } }[] };

/** The curve itself, from where a movement begins to where it ends. */
function Curve({ as }: { as: string }) {
  const [a, b, c, d] = as.match(/-?[\d.]+/g)!.map(Number), at = (x: number, y: number) => `${x * 48} ${48 - y * 48}`;
  return <svg className="curve" viewBox="-1 -20 50 70" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={`M${at(0, 0)}C${at(a, b)} ${at(c, d)} ${at(1, 1)}`} /></svg>;
}
/** What a token does, and nothing else. How each kind looks is in the page's style. */
const Sample = ({ name, kind }: { name: string; kind: string }) => (
  <i className="sample" data-kind={kind} aria-hidden="true" style={{ "--of": `var(--${name})` } as CSSProperties}>{["font", "text", "weight"].includes(kind) && "Ag"}</i>
);
function Live({ family }: { family: Named }) {
  const look = useLook(), box = useRef<HTMLDivElement>(null), [over, run] = useOver(look), moves = family.slug === "motion";
  useReach(box, `${family.name}, each at work`);
  return (
    <div className="family" ref={box}>
      {moves && <div className="play"><Button onClick={run}>Play</Button><p>Your computer asks for less motion, so nothing moves here.</p></div>}
      <ul className="specimens" data-over={over}>
        {family.tokens.map(({ css }) => {
          const name = css.slice(2), value = valueOf(look, name);
          return <li key={css}>{name === "ease" ? <Curve as={curves[look.ease].as ?? themes(look.base).light.get("ease")!} /> : <Sample name={name} kind={family.slug === "colours" ? "colour" : name.split("-")[0]} />}<code>{css}</code><span>{value}</span></li>;
        })}
      </ul>
    </div>
  );
}
function Figma({ family }: { family: Named }) {
  const look = useLook(), box = useRef<HTMLDivElement>(null), there = family.tokens.filter((t) => t.figma), two = there.some((t) => t.figma!.values.length > 1);
  useReach(box, `${family.name} in Figma`);
  return (
    <div className="family" ref={box}>
      <table>
        <thead><tr><th scope="col">Variable</th>{two ? <><th scope="col">Light</th><th scope="col">Dark</th></> : <th scope="col">Value</th>}</tr></thead>
        <tbody>{there.map(({ css, figma }) => (
          <tr key={css}><td>{figma!.name}</td>{figma!.values.map((v, i) => <td key={i} colSpan={two && figma!.values.length < 2 ? 2 : undefined}>{v.startsWith("#") && <i className="chip" style={{ background: v.replace(/ (\d+)%$/, (_, part: string) => Math.round(Number(part) * 2.55).toString(16).padStart(2, "0")) }} />}{v}</td>)}</tr>
        ))}</tbody>
      </table>
      {there.length < family.tokens.length && <p><code>--ease</code> stays in the code: a curve is four numbers, and a variable holds one.</p>}
      {(changed(look) > 0 || look.base !== "paper") && <p>As the kit has them in Paper, before your changes.</p>}
    </div>
  );
}
/** One family of tokens, three ways to see it, as a part is seen. */
export function FamilySides({ family, side, onSide }: { family: Named; side: string; onSide: (side: string) => void }) {
  const look = useLook();
  return (
    <Tabs className="stage" value={side} onValueChange={(v) => onSide(v as string)} tabs={[
      { value: "live", label: "Live", panel: <Live key={family.slug} family={family} /> },
      { value: "code", label: "Code", panel: <Script key={family.slug} name={family.name} code={linesFor(look, family.tokens.map((t) => t.css.slice(2)))} /> },
      { value: "figma", label: "Figma", panel: <Figma key={family.slug} family={family} /> },
    ]} />
  );
}
