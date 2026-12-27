import type { ReactNode } from "react";
import { BASE, BASE_UI, GITHUB, STARTER } from "../address.ts";
import type { Site } from "../parts.ts";
import { Frame, Index, out } from "./Frame.tsx";
import { Live } from "./Live.tsx";
import { film, shownOf } from "./pictures.ts";

const START = `git init
git add .
git commit -m "My own copy"
npm install
npx playwright install chromium
npm run storybook`;
/** From the download to a change that has come home. Beside each step is what you choose, type or read there. */
const steps = ({ was, now, plugin, skill }: Site["change"]): [what: string, about: ReactNode, there: ReactNode][] => [
  ["Download the starter", "Unpack it. The parts, the plugin and a kit that’s ready to draw are all in there.", <a href={STARTER}>nostos-starter.zip</a>],
  ["Draw it in Figma", "In a new, empty file choose Plugins, Development, Import plugin from manifest. Run the plugin, choose the folder of the kit, and press Draw.", <pre>{"figma/plugin/manifest.json\nfigma/kit"}</pre>],
  ["Run it", "The Storybook’s first page shows every part. Keep it in git from the start: each kit you make names the commit it came from.", <Live piece="Command" lines={START} />],
  ["Change something in Figma", "A colour, a size, a corner, a whole look. In the plugin press Your changes, then Copy.", <pre>{plugin}</pre>],
  ["Paste it to your agent", "Open the folder with Claude Code, or another agent that reads skills. It says which lines of code the change is, and asks.", <pre>{skill}</pre>],
  ["Say yes", "Only then it writes them, and shows each part before and after.", <pre><del>- --accent: {was};</del>{"\n"}<ins>+ --accent: {now};</ins></pre>],
];
const inside = ({ parts, components, variants, variables, looks }: Site["numbers"]): [what: ReactNode, about: string, where: string][] => [
  [`${parts} parts`, "Plain React on Base UI. Files in your project, not a package of ours.", "src/"],
  [`${components} Figma components`, `With ${variants} variants, measured from the parts and ready to draw.`, "figma/kit/"],
  [<a href={`${BASE}tokens/`}>{variables} Figma variables</a>, "Every colour in light and dark, the sizes and letters the parts share, and how long they move.", "src/tokens.css"],
  [`${looks} looks`, "Paper, Ink and Soft. Each is one file of tokens.", "looks/"],
  ["1 plugin", "Draws the kit, checks the file against it, and lists what someone changed.", "figma/plugin/"],
  ["1 skill", "Teaches the agent you already use to make the kit, and to take changes home.", ".claude/skills/"],
];
const Room = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section className="room grid" aria-labelledby={id}><h2 id={id}>{title}</h2><div>{children}</div></section>;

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
      <Room id="how" title="How to use it">
        <p>You need the Figma desktop app, where a free account is enough, and Node 22.12 or later.</p>
        <ol className="steps">{steps(site.change).map(([what, about, there]) => <li key={what}><h3>{what}</h3><p>{about}</p><div>{there}</div></li>)}</ol>
        <Live piece="Film" {...film} />
        <div className="also">
          <section><h3>From code to Figma</h3><p>Change a token or a part, and ask your agent to make the kit again. Press Draw in the same file. What you changed in Figma stays as you made it.</p></section>
          <section><h3>With your own design system</h3><p>It needs React components in a Storybook, with their colours and sizes as CSS variables, in git. Put the skill in your project and ask your agent: “Draw my design system in Figma.” <a href={`${GITHUB}#bring-your-own`} {...out}>Bring your own</a></p></section>
        </div>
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
