import { Component, Suspense, useRef, useState, type ReactNode } from "react";
import { Button } from "../../starter/src/button/Button";
import { Tabs } from "../../starter/src/tabs/Tabs";
import { copy } from "./copy.ts";
import { Diamond } from "./Diamond.tsx";
import { changed } from "./look.ts";
import { useReach } from "./reach.ts";
import { example } from "./shown.ts";
import { useLook } from "./wear.ts";

/** What a stage needs to know of a part. */
export type Shown = { slug: string; name: string; drawn: { name: string; src: string; width: number; height: number }[] };

const Live = ({ slug }: { slug: string }) => { const { It } = example.use(slug); return <div className="live"><div><It /></div></div>; };

/** Code as it is written, and a button that copies it. */
export function Script({ code, name }: { code: string; name: string }) {
  const box = useRef<HTMLPreElement>(null);
  useReach(box, `${name} in code`);
  return <div className="code"><pre ref={box}><code>{code}</code></pre><Button onClick={() => void copy(code)}>Copy</Button></div>;
}
const Code = ({ slug, name }: { slug: string; name: string }) => <Script code={example.use(slug).code} name={name} />;
export const pictured = (name: string) => `${name} in Figma, in each of its variants, in light and in dark`;
/** Figma's own pictures, so they stay as it drew them. */
function Figma({ name, drawn }: Shown) {
  const box = useRef<HTMLDivElement>(null), look = useLook();
  useReach(box, `${name} in Figma`);
  return (
    <div className="figma" ref={box}><div>
      {(changed(look) > 0 || look.base !== "paper") && <p>As Figma drew it in Paper, before your changes.</p>}
      {drawn.map((d) => <figure key={d.name}><figcaption><Diamond />{d.name}</figcaption><img src={d.src} width={d.width} height={d.height} alt={pictured(d.name)} /></figure>)}
    </div></div>
  );
}

/** Until an example is there it says so. One that was lost on the way takes nothing else with it, and can be asked for again. */
class Held extends Component<{ slug: string; children: ReactNode }, { lost: boolean }> {
  state = { lost: false };
  static getDerivedStateFromError() { return { lost: true }; }
  render() {
    if (!this.state.lost) return <Suspense fallback={<p className="wait" role="status">On its way</p>}>{this.props.children}</Suspense>;
    return <div className="lost" role="alert"><p>It didn’t load.</p><Button onClick={() => { void example.ask(this.props.slug); this.setState({ lost: false }); }}>Try again</Button></div>;
  }
}
/** One part, three ways to see it: at work, as you write it, and as Figma has it. */
export function Sides({ part, side, onSide }: { part: Shown; side: string; onSide: (side: string) => void }) {
  return (
    <Tabs className="stage" value={side} onValueChange={(v) => onSide(v as string)} tabs={[
      { value: "live", label: "Live", panel: <Held key={part.slug} slug={part.slug}><Live slug={part.slug} /></Held> },
      { value: "code", label: "Code", panel: <Held key={part.slug} slug={part.slug}><Code slug={part.slug} name={part.name} /></Held> },
      { value: "figma", label: "Figma", panel: <Figma key={part.slug} {...part} /> },
    ]} />
  );
}
export default function Stage({ part }: { part: Shown }) {
  const [side, turn] = useState("live");
  return <Sides part={part} side={side} onSide={turn} />;
}
export const ready = ({ part }: { part: Shown }) => example.ask(part.slug);
