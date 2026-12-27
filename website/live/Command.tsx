import { Button } from "../../starter/src/button/Button";
import { copy } from "./copy.ts";

/** What to type, and a button that copies it. */
export default function Command({ lines }: { lines: string }) {
  return <div className="command"><pre>{lines}</pre><Button kind="quiet" onClick={() => void copy(lines)}>Copy</Button></div>;
}
