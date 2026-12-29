// The first script of every page. The page is there without it: this brings its pieces to life, each as it comes near.
import "../style/parts.ts";
import "../style/site.css";
import { valueOf } from "./look.ts";
import { load, type Name } from "./pieces.ts";
import { watchReach } from "./reach.ts";
import { begin, onLook } from "./wear.ts";

declare global { interface Window { nostosEarly?: Element } }

/** Every value a page names is that of the look that is on. */
const values = document.querySelectorAll<HTMLElement>("[data-value]");
const told = (look: Parameters<Parameters<typeof onLook>[0]>[0]) => values.forEach((el) => { el.textContent = valueOf(look, el.dataset.value!); });
onLook(told);
begin();
document.querySelectorAll<HTMLElement>("[data-reach]").forEach((el) => watchReach(el, el.dataset.reach!));

const begun = new WeakSet<HTMLElement>();
async function wake(el: HTMLElement) {
  if (begun.has(el)) return;
  begun.add(el);
  near.unobserve(el);
  const props = JSON.parse(el.dataset.props ?? "{}") as never;
  const there = await Promise.all([import("./hydrate.ts"), load[el.dataset.live as Name]().then(async (piece) => { await piece.ready?.(props); return piece.default; })]).catch(() => undefined);
  // Lost on the way, as the browser says itself: it is asked for again at the next press, or when the connection is back.
  if (!there) return void begun.delete(el);
  // What was pressed while its script was on its way.
  let early: Element | undefined;
  there[0].hydrate(el, there[1], props, () => {
    el.dataset.on = "";
    if (window.nostosEarly && el.contains(window.nostosEarly)) { early = window.nostosEarly; window.nostosEarly = undefined; }
  }, () => early?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })));
}
const near = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) void wake(e.target as HTMLElement); }, { rootMargin: "400px" });
document.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => near.observe(el));
// The bar is always at hand, but it can wait for what the visitor came to see.
const later = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 200));
later(() => document.querySelectorAll<HTMLElement>('[data-live="Make"]').forEach((el) => void wake(el)));
addEventListener("click", (e) => { const el = (e.target as Element).closest?.<HTMLElement>("[data-live]:not([data-on])"); if (el) void wake(el); }, true);
addEventListener("focusin", (e) => { const el = (e.target as Element).closest?.<HTMLElement>("[data-live]:not([data-on])"); if (el) void wake(el); });
addEventListener("online", () => document.querySelectorAll<HTMLElement>("[data-live]:not([data-on])").forEach((el) => near.observe(el)));
if (window.nostosEarly) { const el = window.nostosEarly.closest<HTMLElement>("[data-live]"); if (el) void wake(el); }
