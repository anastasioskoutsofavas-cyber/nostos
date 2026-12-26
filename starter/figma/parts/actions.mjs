import { copy, example, exampleOf, hoverAndFocus, rest, separator, slot, text, Theme } from "./shared.mjs";

const toggle = (Label, Pressed = "No") => copy(Label.toLowerCase(), "toggle", { Pressed, ...rest }, { Label });
const quiet = (Label, nth, State = "Rest") => ({ ...copy(Label.toLowerCase(), "button", { Kind: "Quiet", State }, { Label }), at: `> .button:nth-of-type(${nth})` });

export default [
  {
    key: "button", name: "Button", level: "Atoms", about: "Does something. Primary is for the one thing a page is for.",
    looks: { Theme, Kind: ["Primary", "Secondary", "Quiet"], State: ["Rest", "Hover", "Focus", "Disabled"] },
    states: hoverAndFocus,
    story: ({ Kind, State }) => exampleOf("actions-button", Kind, State),
    root: ".button", props: [text("Label", "Save")],
    tree: { name: "button", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: "Strong" }] },
  },
  {
    key: "icon-button", name: "Icon button", level: "Atoms", about: "A small button that shows an icon only. The ones in fields, drawers and toasts are this one.",
    looks: { Theme, State: ["Rest", "Hover", "Focus", "Disabled"] }, states: hoverAndFocus, story: ({ State }) => example("actions-icon-button", State),
    root: ".icon-button", props: [slot("Icon")],
    tree: { name: "icon-button", kind: "frame", layers: [{ name: "icon", kind: "slot", prop: "Icon", layers: [{ name: "cross", kind: "shape", at: "> svg" }] }] },
  },
  {
    key: "toggle", name: "Toggle", level: "Atoms", about: "A button that stays pressed until it is pressed again.",
    looks: { Theme, Pressed: ["No", "Yes"], State: ["Rest", "Hover", "Focus", "Disabled"] }, states: hoverAndFocus, story: ({ Pressed, State }) => exampleOf("actions-toggle", Pressed === "Yes" ? "On" : "Off", State),
    root: ".button", props: [text("Label", "Pin")],
    tree: { name: "toggle", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: "Strong" }] },
  },
  {
    key: "toggle-group", name: "Toggle group", level: "Molecules", about: "Toggles that belong together: one of them at a time, or several.",
    looks: { Theme }, story: "actions-toggle-group--rest", root: ".toggle-group", props: [slot("Toggles", "toggle")],
    tree: { name: "toggle-group", kind: "frame", wide: false, layers: [{ name: "toggles", kind: "slot", prop: "Toggles", layers: [toggle("Day"), toggle("Week", "Yes"), toggle("Month")] }] },
  },
  {
    key: "toolbar", name: "Toolbar", level: "Organisms", about: "What can be done with something, in one row.",
    looks: { Theme }, story: "actions-toolbar--rest", root: ".toolbar", props: [slot("Items", "toggle-group", "button", "toggle", "separator")],
    tree: { name: "toolbar", kind: "frame", layers: [{ name: "items", kind: "slot", prop: "Items", layers: [
      copy("which", "toggle-group", {}, undefined, { Toggles: [toggle("All", "Yes"), toggle("Paid"), toggle("Late")] }),
      separator("line", "Vertical", "> .separator:nth-of-type(2)"),
      quiet("Export", 1),
      quiet("Delete", 2, "Disabled"),
      separator("second line", "Vertical", "> .separator:nth-of-type(3)"),
      { name: "help", kind: "frame", at: "> .toolbar-link", layers: [{ name: "words", kind: "text", at: "> .toolbar-link", style: "Body" }] },
    ] }] },
  },
];
