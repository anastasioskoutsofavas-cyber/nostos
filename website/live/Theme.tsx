import { IconButton } from "../../starter/src/button/IconButton";
import { setLook, useLook } from "./wear.ts";

const line = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const Sun = () => <svg {...line}><circle cx="8" cy="8" r="2.75" /><path d="M8 1.5v1.25M8 13.25v1.25M1.5 8h1.25M13.25 8h1.25M3.4 3.4l.9.9M11.7 11.7l.9.9M3.4 12.6l.9-.9M11.7 4.3l.9-.9" /></svg>;
const Moon = () => <svg {...line}><path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" /></svg>;

export default function Theme() {
  const { dark } = useLook();
  return <IconButton label={dark ? "Light" : "Dark"} onClick={() => setLook({ dark: !dark })}>{dark ? <Sun /> : <Moon />}</IconButton>;
}
