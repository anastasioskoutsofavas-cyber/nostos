import { useRef, type ReactNode } from "react";
import { Button } from "../../starter/src/button/Button";
import { STARTER } from "../address.ts";
import Command from "./Command.tsx";
import { clock, Player, Sign, type Play } from "./Player.tsx";

type Change = { was: string; now: string; plugin: string; skill: string };
type Props = Record<"film" | "first", { large: string; phone: string }> & { lasts: number; starts: number[]; change: Change };

const START = `git init
git add .
git commit -m "My own copy"
npm install
npx playwright install chromium
npm run storybook`;
/** From the download to a change that has come home, and one that goes back. Beside each step is what you choose, type or read there. */
const steps = ({ was, now, plugin, skill }: Change): [what: string, about: string, there: ReactNode][] => [
  ["Download the starter", "Unpack it. The parts, the plugin and a kit that’s ready to draw are all in there.", <a href={STARTER}>nostos-starter.zip</a>],
  ["Draw it in Figma", "In a new, empty file choose Plugins, Development, Import plugin from manifest. Run the plugin, choose the folder of the kit, and press Draw.", <pre>{"figma/plugin/manifest.json\nfigma/kit"}</pre>],
  ["Run it", "The Storybook’s first page shows every part. Keep it in git from the start: each kit you make names the commit it came from.", <Command lines={START} />],
  ["Change something in Figma", "A colour, a size, a corner, a whole look. In the plugin press Your changes, then Copy.", <pre>{plugin}</pre>],
  ["Paste it to your agent", "Open the folder with Claude Code, or another agent that reads skills. It says which lines of code the change is, and asks.", <pre>{skill}</pre>],
  ["Say yes", "Only then it writes them, and shows each part before and after.", <pre><del>- --accent: {was};</del>{"\n"}<ins>+ --accent: {now};</ins></pre>],
  ["And the other way round", "Change a token or a part in the code, commit it, and make the kit again. In the same Figma file choose the kit, and press Draw. What you changed in Figma stays as you made it.", <pre>{"npm run build-storybook\nnpm run kit"}</pre>],
];

/** The whole circle as a film, and the same steps to read. Each step takes the film to its place. */
export default function Film({ film, first, lasts, starts, change }: Props) {
  const play = useRef<Play>(null), all = steps(change);
  return (
    <>
      <figure className="film">
        <Player {...{ film, first, lasts, play }} steps={all.map(([name], i) => ({ name, at: starts[i] }))} says="The whole circle in seven steps, each told below" />
        <figcaption>Figma and the browser are filmed as they are. The terminal and the agent are redrawn, in their own words. Waits are cut short, and there is no sound.</figcaption>
      </figure>
      <ol className="steps">
        {all.map(([what, about, there], i) => (
          <li key={what}>
            <h3>{what}</h3>
            <Button kind="quiet" className="watch" data-at={starts[i]} onClick={() => play.current?.(starts[i])}><Sign />Watch {clock(starts[i])}<span className="unseen">, step {i + 1}, {what}</span></Button>
            <p>{about}</p><div>{there}</div>
          </li>
        ))}
      </ol>
    </>
  );
}
