import type { ReactNode } from "react";
import { BASE, BASE_UI, GITHUB, STARTER } from "../address.ts";
import type { Site } from "../parts.ts";
import { Frame, Index, out } from "./Frame.tsx";
import { Live } from "./Live.tsx";
import { film, shownOf } from "./pictures.ts";

const inside = ({ parts, components, variants, variables, looks }: Site["numbers"]): [what: ReactNode, about: string, where: string][] => [
  [`${parts} parts`, "Plain React on Base UI. Files in your project, not a package of ours.", "src/"],
  [`${components} Figma components`, `With ${variants} variants, measured from the parts and ready to draw.`, "figma/kit/"],
  [<a href={`${BASE}tokens/`}>{variables} Figma variables</a>, "Every colour in light and dark, the sizes and letters the parts share, and how long they move.", "src/tokens.css"],
  [`${looks} looks`, "Paper, Ink and Soft. Each is one file of tokens.", "looks/"],
  ["1 plugin", "Draws the kit, checks the file against it, and lists what someone changed.", "figma/plugin/"],
  ["1 skill", "Teaches the agent you already use to make the kit, and to take changes home.", ".claude/skills/"],
];
/** What a room says stands at its right. What is `wide` comes under it, over all of the grid. */
const Room = ({ id, title, wide, children }: { id: string; title: string; wide?: ReactNode; children: ReactNode }) => <section className="room grid" aria-labelledby={id}><h2 id={id}>{title}</h2><div>{children}</div>{wide}</section>;

export const Home = ({ site }: { site: Site }) => (
  <Frame at="">
    <main id="content" tabIndex={-1}>
      <header className="opening grid">
        <h1>One design system, in code and in Figma</h1>
        <div>
          <p>All {site.numbers.parts} elements of <a href={BASE_UI} {...out}>Base UI</a>, as plain React parts and as real Figma components. Change either one, and take it to the other.</p>
          <a className="button" data-kind="primary" href={STARTER}>Download the starter</a>
        </div>
      </header>
      <Live piece="System" 
        families={site.families.map((f) => ({ ...f, tokens: f.tokens.map(({ css, figma }) => ({ css, figma })) }))}
        levels={site.levels.map((l) => ({ name: l.name, parts: l.parts.map((p) => ({ ...shownOf(p), about: p.about })) }))}
      />
      <Room id="how" title="How to use it" wide={<Live piece="Film" {...film} change={site.change} />}>
        <p>You need the Figma desktop app, where a free account is enough, and Node 22.12 or later.</p>
      </Room>
      <Room id="own" title="With your own design system">
        <p>It needs React components in a Storybook, with their colours and sizes as CSS variables, in git. Put the skill in your project and ask your agent: “Draw my design system in Figma.” <a href={`${GITHUB}#bring-your-own`} {...out}>Bring your own</a></p>
      </Room>
      <Room id="inside" title="What’s inside"><dl className="ruled">{inside(site.numbers).map(([what, about, where]) => <div key={where}><dt>{what}</dt><dd>{about}</dd><dd><code>{where}</code></dd></div>)}</dl></Room>
      <Room id="not-yet" title="What it can’t do yet">
        <ul className="ruled">
          <li>Take a whole new layer or part you made in Figma back to the code. It names it, and you say what it is.</li>
          <li>Read components in anything but React.</li>
          <li>Draw a picture inside a part, or what CSS adds with <code>::before</code>. It says so instead.</li>
          <li>Use one variable with a light and a dark mode. Figma’s free plan has none, so each theme has variables of its own.</li>
          <li>Run by itself. You choose when to draw, and when to take something home.</li>
        </ul>
      </Room>
      <div className="under grid"><Index site={site} /></div>
    </main>
  </Frame>
);
