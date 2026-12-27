// The look that is on: kept in the browser for the next page, and put on before that page is seen, by the script in its head.
import { useSyncExternalStore } from "react";
import { BASE } from "../address.ts";
import { first, sound, worn, type Look, type Tint } from "./look.ts";

/** What the head's script reads: the look as CSS, with nothing left to work out. */
export const LOOK = "nostos-look", WORN = "nostos-worn", SHEET = "worn";
/** Another version of the website may work a look out differently: what it left isn't put on. */
declare const __VERSION__: string;

const kept = () => { try { return sound(JSON.parse(localStorage.getItem(LOOK) ?? "null")); } catch { return first; } };
const heard = new Set<(look: Look) => void>();
let now = first;

function wear() {
  const css = worn(now, `${BASE}fonts/`), theme = now.dark ? "dark" : "light";
  let sheet = document.getElementById(SHEET);
  if (!sheet) { sheet = document.createElement("style"); sheet.id = SHEET; document.head.append(sheet); }
  if (sheet.textContent !== css) sheet.textContent = css;
  document.documentElement.dataset.theme = theme;
  return JSON.stringify({ v: __VERSION__, theme, css });
}
const say = () => heard.forEach((hear) => hear(now));

export function setLook(to: Partial<Look>) {
  now = { ...now, ...to };
  const css = wear();
  // A private window may keep nothing: the page still changes.
  try { localStorage.setItem(LOOK, JSON.stringify(now)); localStorage.setItem(WORN, css); } catch { /* Only the next page forgets it. */ }
  say();
}
/** A colour changed by hand, in the theme that is on. */
export const tint = (to: Tint) => setLook(now.dark ? { night: { ...now.night, ...to } } : { light: { ...now.light, ...to } });

/** One of the five is itself in both themes. One of the visitor's own is what it is in light, and is made to be read in dark. */
export const setColour = (colour: string) => { const night = { ...now.night }; delete night.accent; setLook({ colour, night }); };

export const onLook = (hear: (look: Look) => void) => { heard.add(hear); return () => { heard.delete(hear); }; };
export const lookNow = () => now;
/** The first look is what the page was drawn in, so that is what it starts from. */
export const useLook = () => useSyncExternalStore(onLook, lookNow, () => first);

/** Takes up what was kept, and follows what another page or window changes. */
export function begin() {
  const again = () => { const css = (now = kept(), wear()); say(); return css; }, css = again();
  // Another version of the website had worked out what was kept: the next page finds it as this one does.
  try { if (localStorage.getItem(LOOK) && localStorage.getItem(WORN) !== css) localStorage.setItem(WORN, css); } catch { /* As above. */ }
  addEventListener("storage", (e) => { if (e.key === LOOK || e.key === null) again(); });
  addEventListener("pageshow", (e) => { if (e.persisted) again(); });
}
