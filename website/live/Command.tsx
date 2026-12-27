import { Button } from "../../starter/src/button/Button";
import { toast } from "../../starter/src/toast/Toast";

/** What to type, and a button that copies it. */
export default function Command({ lines }: { lines: string }) {
  const copy = () => navigator.clipboard.writeText(lines).then(() => { toast.add({ title: "Copied" }); }, () => { toast.add({ type: "error", title: "Your browser didn’t let the page copy it" }); });
  return <div className="command"><pre>{lines}</pre><Button kind="quiet" onClick={() => void copy()}>Copy</Button></div>;
}
