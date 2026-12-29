// The plugin's side in Figma: it takes a kit from its window, says what drawing it would do, and draws once a person
// says yes. Then it checks what is drawn, and compares it with the code. Nothing leaves the computer: the kit is read from it and drawn in the file that is open.
import type { Kit } from "../../skills/figma-design-system/scripts/kit-format.mjs";
import { check } from "./check.ts";
import { compareSizes, pictureOf } from "./compare.ts";
import { draw, plan } from "./draw.ts";
import { isToDo, type Change } from "./settle.ts";
import { summary } from "./summary.ts";
import { linesOf, textOf, yoursOf } from "./yours.ts";

/** `back`: with the code's values over what someone changed. */
type Asked = { ask: "plan"; kit: string } | { ask: "draw"; back?: boolean } | { ask: "back" | "yours" | "check" | "compare" } | { ask: "look"; at: number };

let kit: Kit | null = null;
/** What the window said that drawing will do, and what it will do with the code's values put back, each change by itself. */
let shown = { plan: "", back: "" };
let busy = false;

figma.showUI(__html__, { width: 560, height: 640, themeColors: true });

const post = (message: Record<string, unknown>) => figma.ui.postMessage(message);
/** Lets the window show a line before the next piece of work holds everything up. */
let doing = "";
const tell = (text: string) => {
  doing = text;
  post({ say: "step", text });
};

/** Shows a plan, which is what a person then says yes to. */
async function show(kit: Kit, changes: Change[], { again = false, back = false } = {}) {
  const say = back ? "back" : "plan";
  shown[say] = each(changes);
  post({ say, project: `${kit.project} ${kit.version}`, again, drawn: (await compareSizes(kit)).some((c) => c.figma), changes: summary(changes, kit) });
}
const each = (changes: Change[]) => JSON.stringify(changes.map(({ what, says }) => [what, says]));

/** What someone changed, in words for the window, to copy, and to save. */
async function handOver(kit: Kit) {
  const list = await yoursOf(kit);
  const name = `${kit.project} changes`.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-/, "");
  post({ say: "yours", lines: linesOf(list, kit), stays: list.stays, text: textOf(list, kit), file: `${JSON.stringify(list, null, 1)}\n`, name: `${name}.json` });
}

const today = () => {
  const d = new Date();
  const month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()];
  return `${d.getDate()} ${month} ${d.getFullYear()}`;
};

figma.ui.onmessage = async (message: Asked) => {
  // A picture only reads, and a person can page faster than Figma draws them: each one asked for is answered.
  if (message.ask === "look") {
    if (kit) post({ say: "look", at: message.at, ...(await pictureOf(kit, message.at).catch(() => null)) });
    return;
  }
  if (busy) return;
  busy = true;
  doing = "";
  try {
    if (message.ask === "plan") {
      kit = null;
      shown = { plan: "", back: "" };
      let given: Kit;
      try {
        given = JSON.parse(message.kit);
      } catch {
        throw new Error("This file isn't a kit, or a merge has damaged it. Choose the kit.json that the skill wrote, or make it again with the skill.");
      }
      const changes = await plan(given);
      kit = given;
      await show(kit, changes);
    } else if (message.ask === "draw" && kit) {
      // The file is open beside the window, and what someone changes in it after the plan was read is in no plan they said
      // yes to: they read it again first.
      const { back = false } = message;
      const isShown = (changes: Change[]) => each(changes) === shown[back ? "back" : "plan"];
      const changes = await draw(kit, { today: today(), tell, back, agreed: isShown });
      if (isShown(changes)) {
        figma.commitUndo();
        post({ say: "drawn", changes: changes.filter((c) => isToDo([c])).length, parts: kit.components.length, back });
        figma.viewport.scrollAndZoomIntoView(figma.currentPage.children);
      } else await show(kit, changes, { again: true, back });
    } else if (message.ask === "back" && kit) {
      await show(kit, await plan(kit, { back: true }), { back: true });
    } else if (message.ask === "yours" && kit) {
      await handOver(kit);
    } else if (message.ask === "check" && kit) {
      post({ say: "checked", ...(await check(kit)) });
    } else if (message.ask === "compare" && kit) {
      post({ say: "compared", looks: await compareSizes(kit) });
    }
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    post({ say: "stopped", text: doing ? `Stopped while ${doing[0].toLowerCase()}${doing.slice(1)}: ${why}. Choose the kit again to go on from there.` : why });
  }
  busy = false;
};
