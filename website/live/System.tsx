import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { BASE } from "../address.ts";
import { example } from "./shown.ts";
import { Slide } from "./Slide.tsx";
import { Sides, type Shown } from "./Stage.tsx";

type Named = Shown & { about: string };
/** In the middle of a sentence. */
const within = (name: string) => name.toLowerCase().replace("otp", "OTP");

/** The whole system on one screen: every name, and the one you choose. */
export default function System({ groups }: { groups: { name: string; parts: Named[] }[] }) {
  const [slug, choose] = useState("together"), [side, turn] = useState("live"), all = groups.flatMap((g) => g.parts), part = all.find((p) => p.slug === slug);
  return (
    <Tabs.Root className="system grid" orientation="vertical" value={slug} onValueChange={(v) => choose(v as string)}>
      <Tabs.List className="names" aria-label={`The ${all.length} parts`} activateOnFocus>
        <div className="all" role="presentation"><Tabs.Tab value="together" className="name">All together</Tabs.Tab></div>
        {groups.map((g) => (
          <div key={g.name} role="presentation">
            <b aria-hidden="true">{g.name}</b>
            {g.parts.map((p) => <Tabs.Tab key={p.slug} value={p.slug} className="name" onPointerEnter={() => void example.ask(p.slug)}>{p.name}</Tabs.Tab>)}
          </div>
        ))}
      </Tabs.List>
      <Tabs.Panel className="chosen" value={slug} tabIndex={-1}>
        {part ? <Sides part={part} side={side} onSide={turn} /> : <Slide />}
        <p className="about">
          {part ? <><span>{part.about}</span><a href={`${BASE}${slug}/`}>More on {within(part.name)}</a></> : <span>The same parts from both sides. Move the line, change a token below, or choose one part.</span>}
        </p>
      </Tabs.Panel>
    </Tabs.Root>
  );
}
