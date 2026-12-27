import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Button } from "../../starter/src/button/Button";
import { Combobox } from "../../starter/src/combobox/Combobox";
import { Field } from "../../starter/src/field/Field";
import { toast, Toasts } from "../../starter/src/toast/Toast";
import { Toggle } from "../../starter/src/toggle/Toggle";
import { ToggleGroup } from "../../starter/src/toggle-group/ToggleGroup";
import { copy } from "./copy.ts";
import { FONTS } from "./fonts.ts";
import { changed, colours, fileText, first, shuffled, themes, type Look } from "./look.ts";
import { Colours, Sizes } from "./Panels.tsx";
import { lookNow, setColour, setLook, useLook } from "./wear.ts";

const LOOKS = { paper: "Paper", ink: "Ink", soft: "Soft" };
const faces = [{ value: "inter", label: "Inter" }, { value: "serif", label: "Your computer’s serif" }, { value: "mono", label: "Your computer’s mono" }, ...Object.keys(FONTS).map((name) => ({ value: name, label: name }))];
const many = (n: number) => (n === 1 ? "1 line" : `${n} lines`);

const take = (look: Look) => copy(fileText(look), { title: "Your look is copied", description: `Paste it over src/tokens.css in the starter${Object.hasOwn(FONTS, look.type) ? `, and add ${look.type} to your project` : ""}.` });
/** Puts a whole look in the place of the one that is on. If that had something of the visitor's in it, it can be brought back. */
function replace(to: Look) {
  const was = lookNow(), own = changed(was) > 0;
  setLook(to);
  if (!own) return;
  // The last one is enough: another takes its place.
  const id = "undo";
  toast.add({ id, title: "Your changes were replaced", actionProps: { children: "Undo", onClick: () => { setLook({ ...was, dark: lookNow().dark }); toast.close(id); } } });
}

/** The tokens everything is made of, always at hand: a slim bar under the page on a large window, behind one button on a small one. */
export default function Make() {
  const look = useLook(), [open, turn] = useState(false), opener = useRef<HTMLButtonElement>(null), stays = useRef<HTMLButtonElement>(null), n = changed(look), theme = look.dark ? "dark" : "light";
  const away = (e: KeyboardEvent) => { if (e.key === "Escape" && open) { turn(false); opener.current?.focus(); } };
  return (
    <>
      <aside className="make" aria-labelledby="make" data-open={open || undefined} onKeyDown={away}>
        <Button ref={opener} kind="primary" className="make-open" aria-expanded={open} aria-controls="controls" onClick={() => turn(!open)}>{open ? "Done" : "Make it yours"}</Button>
        <div className="controls" id="controls">
          <h2 id="make">Make it yours</h2>
          <div className="pick">
            <b aria-hidden="true">Look</b>
            <ToggleGroup aria-label="Look" value={[look.base]} onValueChange={([base]) => { if (base) replace({ ...first, base: base as Look["base"], type: look.type, dark: look.dark }); }}>
              {Object.entries(LOOKS).map(([key, name]) => <Toggle key={key} value={key}>{name}</Toggle>)}
            </ToggleGroup>
          </div>
          <div className="pick hues">
            <b aria-hidden="true">Colour</b>
            <RadioGroup className="swatches" aria-label="Colour" value={look.dark && look.night.accent ? "" : look.colour} onValueChange={(colour) => setColour(colour as string)}>
              {Object.entries(colours).map(([key, c]) => <Radio.Root key={key} value={key} className="swatch" aria-label={c.name} title={c.name} style={{ "--swatch": c[theme]?.[0] ?? themes(look.base)[theme].get("accent") } as CSSProperties} />)}
            </RadioGroup>
          </div>
          <Colours />
          <div className="font"><Field label="Font"><Combobox options={faces} value={faces.find((f) => f.value === look.type)} onValueChange={(f) => { if (f) setLook({ type: (f as (typeof faces)[number]).value }); }} triggerLabel="Show all the fonts" empty="Not in this list" /></Field></div>
          <Sizes />
          <div className="take">
            <Button ref={stays} onClick={() => void take(look)}>{n ? `Copy ${many(n)}` : "Copy tokens"}</Button>
            {(n > 0 || look.base !== "paper") && <Button kind="quiet" onClick={() => { replace({ ...first, dark: look.dark }); stays.current?.focus(); }}>Reset</Button>}
            <Button kind="quiet" onClick={() => replace(shuffled(look.dark))}>Shuffle</Button>
          </div>
        </div>
      </aside>
      <Toasts />
    </>
  );
}
