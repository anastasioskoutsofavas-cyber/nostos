import { Button } from "../src/button/Button";
import { Tooltip } from "../src/tooltip/Tooltip";

export default { title: "Over the page/Tooltip" };
export const Open = () => <Tooltip text="Copies the link" defaultOpen><Button>Share</Button></Tooltip>;
/** One is open at a time: go to the others by keyboard, or by pointer. */
export const Sides = () => (
  <div style={{ display: "grid", justifyItems: "center", gap: "var(--space-6)", paddingBlock: "2.5rem" }}>
    <Tooltip side="top" text="At the top"><Button>Top</Button></Tooltip>
    <Tooltip side="right" text="At the right" defaultOpen><Button>Right</Button></Tooltip>
    <Tooltip side="bottom" text="At the bottom"><Button>Bottom</Button></Tooltip>
    <Tooltip side="left" text="At the left"><Button>Left</Button></Tooltip>
  </div>
);
