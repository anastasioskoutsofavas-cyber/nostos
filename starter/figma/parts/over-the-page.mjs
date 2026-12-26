// What opens over the page. The windows and the boxes differ in what they hold; what they hold are the other parts.
import { checkbox, copy, exampleOf, field, iconButton, input, rest, slot, text, Theme } from "./shared.mjs";

const said = (name, at, style) => ({ name, kind: "text", at, prop: name[0].toUpperCase() + name.slice(1), style });
const buttons = (no, yes) => ({ name: "buttons", kind: "slot", at: "> .dialog-buttons", prop: "Buttons", layers: [
  copy("no", "button", { Kind: "Secondary", ...rest }, { Label: no }),
  copy("yes", "button", { Kind: "Primary", ...rest }, { Label: yes }),
] });

export default [
  {
    key: "dialog", name: "Dialog", level: "Organisms", about: "A window over the page, for one thing to do before going on.",
    looks: { Theme }, story: "over-the-page-dialog--open", root: ".dialog",
    props: [text("Title", "Share this folder"), text("Text", "They get a link, and can open everything in it."), slot("Content", "field", "select", "checkbox-group", "radio-group"), slot("Buttons", "button")],
    tree: { name: "dialog", kind: "frame", layers: [
      said("title", "> .dialog-title", "Title"),
      said("text", "> .dialog-text", "Body"),
      { name: "content", kind: "slot", at: "> .dialog-content", prop: "Content", layers: [field("email", "Email", "For more than one, put commas between them.", input("ada@example.com"))] },
      buttons("Cancel", "Send the link"),
    ] },
  },
  {
    key: "alert-dialog", name: "Alert dialog", level: "Organisms", about: "Asks before something that can't be taken back. Only its buttons close it.",
    looks: { Theme }, story: "over-the-page-alert-dialog--open", root: ".dialog", props: [text("Title", "Delete this invoice?"), text("Text", "It goes for everyone, and it can’t be brought back."), slot("Buttons", "button")],
    tree: { name: "alert-dialog", kind: "frame", layers: [said("title", "> .dialog-title", "Title"), said("text", "> .dialog-text", "Body"), buttons("Keep it", "Delete")] },
  },
  {
    key: "drawer", name: "Drawer", level: "Organisms", about: "A panel from the side of the page, as tall as that.",
    looks: { Theme }, story: "over-the-page-drawer--open", root: ".drawer", props: [text("Title", "Filters"), slot("Content")],
    tree: { name: "drawer", kind: "frame", layers: [{ name: "all", kind: "frame", at: "> .drawer-content", layers: [
      { name: "top", kind: "frame", at: "> .drawer-content > .drawer-top", layers: [said("title", "> .drawer-content > .drawer-top > .dialog-title", "Title"), iconButton("close", "> .drawer-content > .drawer-top > .icon-button")] },
      { name: "content", kind: "slot", prop: "Content", layers: [
        field("sent to", "Sent to", "A name, or a part of one.", input("Anyone")),
        copy("status", "checkbox-group", {}, { Label: "Status" }, { Checkboxes: [checkbox("Paid"), checkbox("Sent"), checkbox("Late", "On")] }),
        copy("show", "button", { Kind: "Primary", ...rest }, { Label: "Show 3 invoices" }),
      ] },
    ] }] },
  },
  {
    key: "popover", name: "Popover", level: "Organisms", about: "A few things to set or to read, beside the button that opens them.",
    looks: { Theme }, story: "over-the-page-popover--open", root: ".popover", props: [text("Title", "Size of the picture"), text("Text", "In millimetres, as it prints."), slot("Content", "field")],
    tree: { name: "popover", kind: "frame", layers: [
      said("title", "> .popover-title", "Strong"),
      said("text", "> .popover-text", "Body"),
      { name: "content", kind: "slot", at: "> .popover-content", prop: "Content", layers: [field("width", "Width", "The height goes with it.", copy("number-field", "number-field", rest, { Words: "148" }))] },
    ] },
  },
  {
    key: "preview-card", name: "Preview card", level: "Molecules", about: "Shows where a link goes, before anyone follows it.",
    looks: { Theme }, story: "over-the-page-preview-card--open", root: ".preview-card", props: [slot("Picture"), text("Title", "Tide tables"), text("Text", "High and low water for forty harbours, every day of the year.")],
    tree: { name: "preview-card", kind: "frame", layers: [
      { name: "picture", kind: "slot", at: "> .preview-card-picture", prop: "Picture", layers: [{ name: "tide", kind: "shape", at: "> .preview-card-picture > svg" }] },
      { name: "words", kind: "frame", at: "> .preview-card-words", layers: [said("title", "> .preview-card-words > .popover-title", "Strong"), said("text", "> .preview-card-words > .popover-text", "Body")] },
    ] },
  },
  {
    key: "toast", name: "Toast", level: "Molecules", about: "Says that something happened, and goes by itself. In red it says what went wrong.",
    looks: { Theme, Kind: ["Plain", "Error"] }, story: ({ Kind }) => exampleOf("over-the-page-toast", Kind, "Rest"),
    root: ".toast", props: [text("Title", "Two invoices wait to be sent"), text("Text", "They go when you’re online again.")],
    tree: { name: "toast", kind: "frame", wide: true, layers: [{ name: "content", kind: "frame", at: "> .toast-content", layers: [
      { name: "words", kind: "frame", at: "> .toast-content > .toast-words", layers: [said("title", "> .toast-content > .toast-words > .toast-title", "Strong"), said("text", "> .toast-content > .toast-words > .toast-text", "Body")] },
      copy("action", "button", { Kind: "Secondary", ...rest }, { Label: "Try now" }),
      iconButton("close", "> .toast-content > .icon-button"),
    ] }] },
  },
  {
    key: "tooltip", name: "Tooltip", level: "Atoms", about: "Says what a control does.",
    looks: { Theme }, story: "over-the-page-tooltip--open", root: ".tooltip", props: [text("Text", "Copies the link")],
    tree: { name: "tooltip", kind: "frame", layers: [
      { name: "arrow", kind: "shape", at: "> .tooltip-arrow > svg" },
      said("text", "> .tooltip-text", "Small"),
    ] },
  },
];
