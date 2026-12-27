import { Suspense, useRef, useState } from "react";
import { Button } from "../../starter/src/button/Button";
import { Tabs } from "../../starter/src/tabs/Tabs";
import { toast } from "../../starter/src/toast/Toast";
import { Diamond } from "./Diamond.tsx";
import { changed } from "./look.ts";
import { useReach } from "./reach.ts";
import { example } from "./shown.ts";
import { useLook } from "./wear.ts";

/** What a stage needs to know of a part. */
export type Shown = { slug: string; name: string; drawn: { name: string; src: string; width: number; height: number }[] };

const Live = ({ slug }: { slug: string }) => { const { It } = example.use(slug); return <div className="live"><div><It /></div></div>; };

function Code({ slug, name }: { slug: string; name: string }) {
  const { code } = example.use(slug), box = useRef<HTMLPreElement>(null);
  useReach(box, `${name} in code`);
  const copy = () => navigator.clipboard.writeText(code).then(() => { toast.add({ title: "Copied" }); }, () => { toast.add({ type: "error", title: "Your browser didn’t let the page copy it" }); });
  return <div className="code"><pre ref={box}><code>{code}</code></pre><Button onClick={() => void copy()}>Copy</Button></div>;
}
/** Figma's own pictures, so they stay as it drew them. */
function Figma({ name, drawn }: Shown) {
  const box = useRef<HTMLDivElement>(null), look = useLook();
  useReach(box, `${name} in Figma`);
  return (
    <div className="figma" ref={box}><div>
      {(changed(look) > 0 || look.base !== "paper") && <p>As Figma drew it in Paper, before your changes.</p>}
      {drawn.map((d) => <figure key={d.name}><figcaption><Diamond />{d.name}</figcaption><img src={d.src} width={d.width} height={d.height} alt={`${d.name} in Figma, in each of its variants, in light and in dark`} /></figure>)}
    </div></div>
  );
}

/** One part, three ways to see it: at work, as you write it, and as Figma has it. */
export function Sides({ part, side, onSide }: { part: Shown; side: string; onSide: (side: string) => void }) {
  return (
    <Tabs className="stage" value={side} onValueChange={(v) => onSide(v as string)} tabs={[
      { value: "live", label: "Live", panel: <Suspense><Live key={part.slug} slug={part.slug} /></Suspense> },
      { value: "code", label: "Code", panel: <Suspense><Code key={part.slug} slug={part.slug} name={part.name} /></Suspense> },
      { value: "figma", label: "Figma", panel: <Figma key={part.slug} {...part} /> },
    ]} />
  );
}
export default function Stage({ part }: { part: Shown }) {
  const [side, turn] = useState("live");
  return <Sides part={part} side={side} onSide={turn} />;
}
export const ready = ({ part }: { part: Shown }) => example.ask(part.slug);
