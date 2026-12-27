// What shows something: words that open and close, pictures, how far something is.
import { amountTop, copy, exampleOf, field, focus, hoverAndFocus, input, rest, slot, text, Theme } from "./shared.mjs";

const Open = ["Yes", "No"];
const track = { name: "track", kind: "frame", at: "> .amount-track", layers: [{ name: "filled", kind: "frame", at: "> .amount-track > .amount-filled" }] };
const paragraph = (n) => ({ name: `paragraph ${n}`, kind: "text", at: `> .scroll-area-view > .scroll-area-content > div > :nth-child(${n})`, style: "Body" });

export default [
  {
    key: "accordion-item", name: "Accordion item", level: "Molecules", about: "A question, and its answer under it.",
    looks: { Theme, Open, State: ["Rest", "Hover", "Focus", "Disabled"] }, states: hoverAndFocus, story: ({ State }) => (State === "Disabled" ? "organisms-accordion--disabled" : "organisms-accordion--rest"),
    root: ({ Open }) => (Open === "Yes" ? ".accordion-item[data-open]" : ".accordion-item:not([data-open])"), props: [text("Title", "When is an invoice late?"), text("Text", "The day after its due date. We send a reminder that morning, and another a week later.")],
    tree: { name: "accordion-item", kind: "frame", wide: true, layers: [
      { name: "button", kind: "frame", at: "> .accordion-top > .accordion-button", layers: [
        { name: "title", kind: "text", at: "> .accordion-top > .accordion-button > .accordion-title", prop: "Title", style: "Strong" },
        { name: "sign", kind: "shape", at: "> .accordion-top > .accordion-button > svg" },
      ] },
      { name: "panel", kind: "frame", at: "> .accordion-panel", layers: [
        { name: "answer", kind: "frame", at: "> .accordion-panel > .accordion-text", layers: [{ name: "text", kind: "text", at: "> .accordion-panel > .accordion-text", prop: "Text", style: "Body" }] },
      ] },
    ] },
  },
  {
    key: "accordion", name: "Accordion", level: "Organisms", about: "Questions with their answers under them.",
    looks: { Theme }, story: "organisms-accordion--rest", root: ".accordion", props: [slot("Items", "accordion-item")],
    tree: { name: "accordion", kind: "frame", wide: true, layers: [{ name: "items", kind: "slot", prop: "Items", layers: [
      copy("late", "accordion-item", { Open: "Yes", ...rest }, { Title: "When is an invoice late?", Text: "The day after its due date. We send a reminder that morning, and another a week later." }),
      copy("change", "accordion-item", { Open: "No", ...rest }, { Title: "Can I change one I’ve sent?", Text: "Yes, until it is paid. Whoever has it gets a note of what changed." }),
      copy("stop", "accordion-item", { Open: "No", ...rest }, { Title: "What happens when I leave?", Text: "You take every invoice with you, in one file." }),
    ] }] },
  },
  {
    key: "collapsible", name: "Collapsible", level: "Organisms", about: "What most people don't need, behind one line.",
    looks: { Theme, Open, State: ["Rest", "Hover", "Focus", "Disabled"] }, states: hoverAndFocus, story: ({ Open, State }) => exampleOf("organisms-collapsible", Open === "Yes" ? "Open" : "Closed", State),
    root: ".collapsible", props: [text("Label", "More settings"), slot("Content")],
    tree: { name: "collapsible", kind: "frame", wide: true, layers: [
      { name: "button", kind: "frame", at: "> .collapsible-button", layers: [{ name: "arrow", kind: "shape", at: "> .collapsible-button > svg" }, { name: "label", kind: "text", at: "> .collapsible-button > span", prop: "Label", style: "Strong" }] },
      { name: "panel", kind: "frame", at: "> .collapsible-panel", layers: [
        { name: "content", kind: "slot", at: "> .collapsible-panel > .collapsible-content", prop: "Content", layers: [field("reference", "Your reference", "It goes in the corner of the invoice.", input("PO 2048"))] },
      ] },
    ] },
  },
  {
    key: "avatar", name: "Avatar", level: "Atoms", about: "Someone's letters. For their picture, fill the circle with it and empty the letters.",
    looks: { Theme }, story: "atoms-avatar--letters", root: ".avatar", props: [text("Letters", "AL")],
    tree: { name: "avatar", kind: "frame", layers: [{ name: "letters", kind: "text", at: "> .avatar-letters", prop: "Letters", style: "Strong" }] },
  },
  {
    key: "meter", name: "Meter", level: "Molecules", about: "How much of something is taken: space, places, a budget.",
    looks: { Theme }, story: "molecules-meter--rest", root: ".amount", props: [text("Label", "Space used"), text("Value", "64%")],
    tree: { name: "meter", kind: "frame", wide: true, layers: [amountTop, track] },
  },
  {
    key: "progress", name: "Progress", level: "Molecules", about: "How far something has come that takes a while.",
    looks: { Theme }, story: "molecules-progress--known", root: ".amount", props: [text("Label", "Sending your invoices"), text("Value", "40%")],
    tree: { name: "progress", kind: "frame", wide: true, layers: [amountTop, track] },
  },
  {
    key: "scroll-area", name: "Scroll area", level: "Organisms", about: "A box that holds more than it shows.",
    looks: { Theme, State: ["Rest", "Focus"] }, states: focus, story: "organisms-scroll-area--rest", root: ".scroll-area", props: [slot("Content")],
    tree: { name: "scroll-area", kind: "frame", wide: true, layers: [
      { name: "view", kind: "frame", at: "> .scroll-area-view", layers: [
        { name: "content", kind: "slot", at: "> .scroll-area-view > .scroll-area-content", prop: "Content", layers: [
          { name: "terms", kind: "frame", at: "> .scroll-area-view > .scroll-area-content > div", layers: [1, 2, 3, 4].map(paragraph) },
        ] },
      ] },
      { name: "bar", kind: "frame", at: "> .scroll-area-bar", layers: [{ name: "thumb", kind: "frame", at: "> .scroll-area-bar > .scroll-area-thumb" }] },
    ] },
  },
  {
    key: "separator", name: "Separator", level: "Atoms", about: "A thin line between things.",
    looks: { Theme, Direction: ["Horizontal", "Vertical"] }, story: ({ Direction }) => `atoms-separator--${Direction.toLowerCase()}`, root: ".separator", props: [],
    tree: { name: "separator", kind: "frame", wide: true },
  },
];
