import { toast } from "../../starter/src/toast/Toast";

/** Copies, and says so. Some browsers don't let a page copy, and some have nothing to copy with. */
export async function copy(text: string, said: { title: string; description?: string } = { title: "Copied" }) {
  try { await navigator.clipboard.writeText(text); } catch { toast.add({ type: "error", title: "Your browser didn’t let the page copy it" }); return; }
  toast.add(said);
}
