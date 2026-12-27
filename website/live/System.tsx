import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { BASE } from "../address.ts";
import { FamilySides, type Named } from "./Family.tsx";
import { example } from "./shown.ts";
import { Slide } from "./Slide.tsx";
import { Sides, type Shown } from "./Stage.tsx";
import { within } from "./within.ts";

type Level = { name: string; parts: (Shown & { about: string })[] };

/** The whole system on one screen, from the tokens to the organisms: every name, and the one you choose. */
export default function System({ families, levels }: { families: Named[]; levels: Level[] }) {
  const [slug, choose] = useState("together"), [side, turn] = useState("live");
  const all = levels.flatMap((l) => l.parts), part = all.find((p) => p.slug === slug), family = families.find((f) => f.slug === slug);
  const rows = [{ name: "Tokens", of: families, ask: undefined }, ...levels.map((l) => ({ name: l.name, of: l.parts, ask: example.ask }))];
  return (
    <Tabs.Root className="system grid" orientation="vertical" value={slug} onValueChange={(v) => choose(v as string)}>
      <Tabs.List className="names" aria-label={`The tokens and the ${all.length} parts`} activateOnFocus>
        <div role="presentation"><Tabs.Tab value="together" className="name">All together</Tabs.Tab></div>
        {rows.map((r) => (
          <div key={r.name} role="presentation">
            <b id={`level-${r.name.toLowerCase()}`} aria-hidden="true">{r.name}</b>
            {r.of.map((p) => <Tabs.Tab key={p.slug} value={p.slug} className="name" aria-describedby={`level-${r.name.toLowerCase()}`} onPointerEnter={() => void r.ask?.(p.slug)}>{p.name}</Tabs.Tab>)}
          </div>
        ))}
      </Tabs.List>
      <Tabs.Panel className="chosen" value={slug} tabIndex={-1}>
        {part ? <Sides part={part} side={side} onSide={turn} /> : family ? <FamilySides family={family} side={side} onSide={turn} /> : <Slide />}
        <div className="about">
          <p>{part?.about ?? family?.about ?? "The same parts from both sides. Move the line, change a token below, or choose one from the list."}</p>
          {part && <a className="button" data-kind="secondary" href={`${BASE}${slug}/`}>See the {within(part.name)} page</a>}
          {family && <a className="button" data-kind="secondary" href={`${BASE}tokens/#${slug}`}>See the {slug.replace("colours", "colour")} tokens</a>}
        </div>
      </Tabs.Panel>
    </Tabs.Root>
  );
}
