import type { ReactNode } from "react";
import { BASE, BASE_UI, GITHUB, storybook } from "../address.ts";
import type { Site } from "../parts.ts";
import { Live } from "./Live.tsx";

/** Leaves the website: in a tab of its own. */
export const out = { target: "_blank", rel: "noopener" };

const Bar = ({ at }: { at: string }) => (
  <header className="bar grid">
    <a className="mark" href={BASE} aria-current={at === "" ? "page" : undefined}>Nostos</a>
    <nav aria-label="Nostos">
      <a className="to-parts" href="#parts">Parts</a>
      <a href={`${BASE}#how`}>How to use it</a>
      <a className="to-tokens" href={`${BASE}tokens/`} aria-current={at === "tokens" ? "page" : undefined}>Tokens</a>
      <a href={storybook()} {...out}>Storybook</a>
      <a href={GITHUB} {...out}>GitHub</a>
    </nav>
    <Live piece="Theme" />
  </header>
);
/** All forty as links. On a part's page they stand beside it, on a small window under it. */
export const Index = ({ groups, at }: { groups: Site["groups"]; at?: string }) => (
  <nav className="index" id="parts" aria-label="All the parts">
    {groups.map((g) => (
      <section key={g.name}><h2>{g.name}</h2><ul>{g.parts.map((p) => <li key={p.slug}><a href={`${BASE}${p.slug}/`} aria-current={p.slug === at ? "page" : undefined}>{p.name}</a></li>)}</ul></section>
    ))}
  </nav>
);
const Foot = () => (
  <footer className="foot grid">
    <p>Nostos, <span lang="el">νόστος</span>: coming home</p>
    <p>Made by <a href="/">Tasos Koutsofavas</a>, AI-first Design Engineer. <a href="/work/nostos/">How it was made</a></p>
    <p>Built on <a href={BASE_UI} {...out}>Base UI</a>, set in Inter. MIT licence. Not affiliated with Figma or Base UI.</p>
  </footer>
);
/** Round every page: what is over it, the bar with the tokens, and what is under it. */
export const Frame = ({ at, children }: { at: string; children: ReactNode }) => (
  <div className="site">
    <a className="skip" href="#content">Skip to the content</a>
    <Bar at={at} />
    {children}
    <Live piece="Make" />
    <Foot />
  </div>
);
