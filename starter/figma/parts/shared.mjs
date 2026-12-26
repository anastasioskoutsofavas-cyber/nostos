// What the maps of all groups are written with.
export const Theme = ["Light", "Dark"];
export const text = (name, of) => ({ name, kind: "TEXT", default: of });
export const slot = (name, ...offers) => ({ name, kind: "SLOT", offers });
/** A copy of another part: which look it is in, by the look of the part it stands in, and with which words. */
export const copy = (name, of, look, set, slots) => ({ name, kind: "copy", of, look: (whole) => ({ Theme: whole.Theme, ...(typeof look === "function" ? look(whole) : look) }), ...(set ? { set } : {}), ...(slots ? { slots } : {}) });
export const rest = { State: "Rest" };
/** What stands in more than one part: a field round a control, and a small button with the icon it has at that place. */
export const input = (words, look = rest) => copy("input", "input", look, { Words: words });
export const field = (name, label, help, control) => copy(name, "field", rest, { Label: label, Help: help }, { Control: [control] });
export const checkbox = (label, Checked = "Off") => copy(label.toLowerCase(), "checkbox", { Checked, ...rest }, { Label: label });
export const iconButton = (name, at) => ({ ...copy(name, "icon-button", rest, undefined, { Icon: [{ name: "icon", kind: "shape", at: `${at} svg` }] }), at });
/** The name and the number over a line that is filled: a slider's, a meter's and progress's. */
export const amountTop = { name: "top", kind: "frame", at: "> .amount-top", layers: [
  { name: "label", kind: "text", at: "> .amount-top > .field-label", prop: "Label", style: "Strong" },
  { name: "value", kind: "text", at: "> .amount-top > .amount-value", prop: "Value", style: "Body" },
] };
export const separator = (name, Direction, at) => ({ ...copy(name, "separator", { Direction }), at });
/** The states that the keyboard and the pointer bring about. The others have an example of their own. */
export const focus = { Focus: ["focus-visible"] };
export const hoverAndFocus = { Hover: ["hover"], ...focus };
/** The example a state is in. The pointer and the keyboard are put on the one at rest. */
export const example = (part, State = "Rest") => `${part}--${["Hover", "Focus"].includes(State) ? "rest" : State.toLowerCase()}`;
/** The same for a part that is set to something as well: `on`, `on-disabled`. */
export const exampleOf = (part, value, State) => `${part}--${value.toLowerCase()}${["Rest", "Hover", "Focus"].includes(State) ? "" : `-${State.toLowerCase()}`}`;
