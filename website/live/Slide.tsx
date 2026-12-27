import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "../../starter/src/button/Button";
import { Checkbox } from "../../starter/src/checkbox/Checkbox";
import { Field } from "../../starter/src/field/Field";
import { Input } from "../../starter/src/input/Input";
import { Progress } from "../../starter/src/progress/Progress";
import { Select } from "../../starter/src/select/Select";
import { Slider } from "../../starter/src/slider/Slider";
import { Switch } from "../../starter/src/switch/Switch";
import { Tabs } from "../../starter/src/tabs/Tabs";
import { Toggle } from "../../starter/src/toggle/Toggle";
import { ToggleGroup } from "../../starter/src/toggle-group/ToggleGroup";
import { Diamond } from "./Diamond.tsx";

/** What each is called in code, what in Figma, and the part itself, which is the same one on both sides. */
const PARTS: [code: string, figma: string, part: ReactNode][] = [
  ['<Field label="Name">', "Field", <Field label="Name"><Input defaultValue="Harbour Ltd" /></Field>],
  ['<Select label="Country">', "Select", <Select label="Country" options={[{ value: "gr", label: "Greece" }, { value: "pt", label: "Portugal" }]} defaultValue="pt" />],
  ["<Tabs tabs={plans}>", "Tabs", <Tabs tabs={[{ value: "plan", label: "Plan", panel: "For as many as you like." }, { value: "receipts", label: "Receipts", panel: "Nothing to pay yet." }]} />],
  ["<ToggleGroup>", "Toggle group", <ToggleGroup aria-label="Which invoices" defaultValue={["all"]}><Toggle value="all">All</Toggle><Toggle value="paid">Paid</Toggle><Toggle value="late">Late</Toggle></ToggleGroup>],
  ['<Slider label="Volume">', "Slider", <Slider label="Volume" defaultValue={40} />],
  ["<Checkbox defaultChecked>", "Checkbox", <Checkbox label="Remind them when it is late" defaultChecked />],
  ['<Button kind="primary">', "Button", <Button kind="primary">Send</Button>],
  ["<Progress value={64}>", "Progress", <Progress label="Sending your invoices" value={64} />],
  ["<Switch defaultChecked>", "Switch", <Switch label="Notifications" defaultChecked />],
];
type Box = { x: number; y: number; w: number; h: number };
const at = (b: Box) => ({ left: b.x, top: b.y, width: b.w, height: b.h });
const KEYS: Record<string, number> = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -25, PageUp: 25, Home: -100, End: 100 };
const inside = (n: number) => Math.min(100, Math.max(0, n));

/** One set of parts seen from two sides, and a line between the sides to move. */
export function Slide() {
  const root = useRef<HTMLDivElement>(null), run = useRef(0);
  const [line, put] = useState(50), [boxes, set] = useState<Box[]>([]), [on, pick] = useState(2);
  // The names stand where the parts do, whatever the look makes of them.
  useEffect(() => {
    const el = root.current!, all = [...el.querySelectorAll<HTMLElement>(".slide-part")];
    let frame = 0;
    const measure = () => {
      frame = 0;
      const from = el.getBoundingClientRect();
      set(all.map((e) => { const r = e.firstElementChild!.getBoundingClientRect(); return { x: r.left - from.left, y: r.top - from.top, w: r.width, h: r.height }; }));
    };
    const seen = new ResizeObserver(() => { frame ||= requestAnimationFrame(measure); });
    [el, ...all, ...all.map((e) => e.firstElementChild!)].forEach((e) => seen.observe(e));
    measure();
    return () => { seen.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(run.current); };
  }, []);

  const stop = () => cancelAnimationFrame(run.current);
  const go = (to: number) => {
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return put(to);
    const from = line, start = performance.now();
    const step = (t: number) => {
      const part = Math.min(1, Math.max(0, (t - start) / 400));
      put(from + (to - from) * (1 - (1 - part) ** 4));
      if (part < 1) run.current = requestAnimationFrame(step);
    };
    run.current = requestAnimationFrame(step);
  };
  const drag = {
    onPointerDown: (e: PointerEvent) => { stop(); e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: PointerEvent) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const r = root.current!.getBoundingClientRect();
      put(inside(((e.clientX - r.left) / r.width) * 100));
    },
  };
  const press = (e: KeyboardEvent) => { const by = KEYS[e.key]; if (by) { e.preventDefault(); stop(); put(inside(line + by)); } };

  return (
    <div className="stage slide" ref={root} style={{ "--at": `${line}%` } as CSSProperties}>
      <div className="canvas" aria-hidden="true" />
      <div className="slide-top" role="group" aria-label="Two sides of the same parts">
        <button type="button" onClick={() => go(line > 99 ? 50 : 100)}>Code</button>
        <button type="button" className="grip" role="slider" aria-label="Where code ends and Figma begins" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(line)} aria-valuetext={`${Math.round(line)}% in code`} {...drag} onKeyDown={press}>
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 1 1 5l4 4M13 1l4 4-4 4" /></svg>
        </button>
        <button type="button" onClick={() => go(line < 1 ? 50 : 0)}>Figma</button>
      </div>
      <div className="slide-parts">{PARTS.map(([, name, part], i) => <div className="slide-part" key={name} onPointerEnter={() => pick(i)} onFocus={() => pick(i)}>{part}</div>)}</div>
      <div className="marks in-code" aria-hidden="true">{boxes.map((b, i) => <code key={i} style={at(b)}><span>{PARTS[i][0]}</span></code>)}</div>
      <div className="marks in-figma" aria-hidden="true">{boxes.map((b, i) => <div key={i} style={at(b)} data-on={i === on || undefined}><span><Diamond />{PARTS[i][1]}</span><b>{Math.round(b.w)} × {Math.round(b.h)}</b></div>)}</div>
      <i className="line" {...drag} />
    </div>
  );
}
