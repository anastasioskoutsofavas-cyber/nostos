// What opens from the bar: a control for every token.
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "../../starter/src/button/Button";
import { Down } from "../../starter/src/icons";
import { Input } from "../../starter/src/input/Input";
import { Popover } from "../../starter/src/popover/Popover";
import { Slider } from "../../starter/src/slider/Slider";
import { Toggle } from "../../starter/src/toggle/Toggle";
import { ToggleGroup } from "../../starter/src/toggle-group/ToggleGroup";
import { bodyOf, contrast, controlOf, cornersOf, curves, fadedOf, isHex, linesOf, markOf, partOf, RANGES, timeOf, titleOf, UNIT, valueOf, weightOf, withPart, type Look, type Tint } from "./look.ts";
import { setLook, tint, useLook } from "./wear.ts";

const Panel = ({ name, value, children }: { name: string; value?: number; children: ReactNode }) => (
  <Popover side="top" title={name} trigger={<button type="button" className="group">{name}{value !== undefined && <span>{value}</span>}<Down /></button>}><div className="panel">{children}</div></Popover>
);

/** Any colour: picked, or written as it is in a design file. Beside it, how well it reads on the page's ground, and whether that is enough. */
function Well({ name, value, least, onTake }: { name: string; value: string; least?: number; onTake: (hex: string) => void }) {
  const look = useLook(), [draft, write] = useState<string | null>(null), reads = contrast(value, valueOf(look, "paper")), low = least !== undefined && reads < least;
  const take = (v: string) => {
    const hex = `#${v.trim().replace(/^#/, "").toLowerCase()}`, long = /^#[0-9a-f]{3}$/.test(hex) ? hex.replace(/[0-9a-f]/g, "$&$&") : hex;
    if (isHex(long)) onTake(long);
  };
  return (
    <div className="well">
      <input type="color" aria-label={`${name}, pick`} value={value} onChange={(e) => take(e.target.value)} />
      <span>{name}</span>
      <Input aria-label={`${name}, code`} value={draft ?? value} spellCheck={false} onValueChange={(v) => { write(v); take(v); }} onBlur={() => write(null)} />
      <span className="reads" data-low={low || undefined}>{least !== undefined && <>{reads.toFixed(1)}{low && <b> low</b>}</>}</span>
    </div>
  );
}
const WELLS: [name: string, token: keyof Tint, least?: number][] = [["Ground", "paper"], ["Text", "ink", 4.5], ["Quiet text", "ink-soft", 4.5], ["Lines", "line"], ["Edges", "line-strong", 3], ["Errors", "danger", 4.5], ["Focus", "focus", 3]];
export function Colours() {
  const look = useLook();
  return (
    <Panel name="Colours">
      <p>In {look.dark ? "dark" : "light"}. The number is how clearly it reads on the ground.</p>
      <Well name="Accent" value={valueOf(look, "accent")} least={3} onTake={(colour) => setLook({ colour })} />
      {WELLS.map(([name, token, least]) => <Well key={token} name={name} value={valueOf(look, token)} least={least} onTake={(v) => tint({ [token]: v })} />)}
    </Panel>
  );
}

/** A slider for one number of the look, within what it can be. */
const Num = ({ label, value, of, to, className }: { label: string; value: number; of: readonly [number, number, number]; to: (v: number) => void; className?: string }) => (
  <Slider label={label} className={className} min={of[0]} max={of[1]} step={of[2]} value={value} onValueChange={(v) => to(v as number)} />
);
/** Three dots, one for each time. They cross over whenever a time or the curve is changed. */
function Runs() {
  const look = useLook(), [over, go] = useState(false), is = [timeOf(look, "quick"), timeOf(look, "steady"), timeOf(look, "slow"), look.ease].join();
  useEffect(() => { const t = setTimeout(() => go((was) => !was), 120); return () => clearTimeout(t); }, [is]);
  return (
    <div className="runs">
      <div data-over={over || undefined} aria-hidden="true"><i /><i /><i /></div>
      <Button onClick={() => go(!over)}>Play</Button>
      <p>Your computer asks for less motion, so nothing moves here.</p>
    </div>
  );
}
export function Sizes() {
  const look = useLook(), { unit } = look, put = (name: keyof typeof RANGES) => (v: number) => setLook({ [name]: v } as Partial<Look>);
  return (
    <>
      <Panel name="Type" value={bodyOf(look)}>
        <Num label="Text" value={bodyOf(look)} of={RANGES.text} to={put("text")} />
        <Num label="Title" value={titleOf(look)} of={RANGES.title} to={put("title")} />
        <Num label="Line height" value={linesOf(look)} of={RANGES.lines} to={put("lines")} />
        <Num label="Weight" value={weightOf(look, "body")} of={RANGES.body} to={put("body")} />
        <Num label="Bold weight" value={weightOf(look, "strong")} of={RANGES.strong} to={put("strong")} />
      </Panel>
      <Panel name="Space" value={unit}>
        <Num label="Grid" className="unit" value={unit} of={UNIT} to={(v) => setLook({ unit: v })} />
        <Num label="Control height" value={controlOf(look)} of={[RANGES.control[0] * unit, RANGES.control[1] * unit, unit]} to={(v) => setLook({ control: v / unit })} />
        <Num label="Marks" value={markOf(look)} of={RANGES.mark} to={put("mark")} />
      </Panel>
      <Panel name="Shape" value={cornersOf(look)}>
        <Num label="Corners" value={cornersOf(look)} of={RANGES.corners} to={put("corners")} />
        <Num label="Shadow" value={partOf(valueOf(look, "shade"))} of={[0, 60, 2]} to={(v) => tint({ shade: withPart(valueOf(look, "shade"), v) })} />
        <Num label="Behind a dialog" value={partOf(valueOf(look, "veil"))} of={[10, 80, 5]} to={(v) => tint({ veil: withPart(valueOf(look, "veil"), v) })} />
        <Num label="Switched off" value={fadedOf(look)} of={[30, 70, 5]} to={(v) => setLook({ faded: v / 100 })} />
      </Panel>
      <Panel name="Motion">
        <Num label="Quick: menus, switches" value={timeOf(look, "quick")} of={RANGES.quick} to={put("quick")} />
        <Num label="Steady: dialogs, accordions" value={timeOf(look, "steady")} of={RANGES.steady} to={put("steady")} />
        <Num label="Slow: drawers, toasts" value={timeOf(look, "slow")} of={RANGES.slow} to={put("slow")} />
        <ToggleGroup aria-label="Curve" value={[look.ease]} onValueChange={([ease]) => { if (ease) setLook({ ease }); }}>{Object.entries(curves).map(([key, c]) => <Toggle key={key} value={key}>{c.name}</Toggle>)}</ToggleGroup>
        <Runs />
      </Panel>
    </>
  );
}
