// Forms. The box to write in, the list of options, the label and the help are each one part; the others are made of them.
import { amountTop, checkbox, copy, example, exampleOf, field, focus, hoverAndFocus, iconButton, input, rest, slot, text, Theme } from "./shared.mjs";

/** What a control for writing can be in, and what one that is set can be. */
const WRITTEN = ["Rest", "Focus", "Invalid", "Disabled"];
const SET = ["Rest", "Focus", "Disabled"];
const same = ({ State }) => ({ State });
const line = { name: "words", kind: "text", at: "> .input-line", prop: "Words", style: "Body" };
const arrow = (at) => ({ name: "arrow", kind: "frame", at, layers: [{ name: "icon", kind: "shape", at: `${at} svg` }] });
const slider = (key, name, about, id, thumbs, value) => ({
  key, name, level: "Molecules", about,
  looks: { Theme, State: SET }, states: focus, story: ({ State }) => exampleOf("molecules-slider", id, State),
  root: ".slider", props: [text("Label", id === "One" ? "Volume" : "Price"), text("Value", value)],
  tree: { name: key, kind: "frame", wide: true, layers: [
    amountTop,
    { name: "control", kind: "frame", at: "> .slider-control", layers: [{ name: "track", kind: "frame", at: "> .slider-control > .amount-track", layers: [
      { name: "filled", kind: "frame", at: "> .slider-control .amount-filled" },
      ...thumbs.map((thumb, i) => ({ name: thumb, kind: "frame", at: `> .slider-control .slider-thumb:nth-of-type(${i + 2})` })),
    ] }] },
  ] },
});

export default [
  {
    key: "input", name: "Input", level: "Atoms", about: "A line to write in. A field round it gives it a name.",
    looks: { Theme, State: WRITTEN }, states: focus, story: ({ State }) => example("atoms-input", State),
    root: ".input", props: [text("Words", "Ada Lovelace")],
    tree: { name: "input", kind: "frame", wide: true, layers: [{ name: "words", kind: "text", prop: "Words", style: "Body" }] },
  },
  {
    key: "password-field", name: "Password field", level: "Molecules", about: "A line for a password, with a button that shows it.",
    looks: { Theme, Shown: ["No", "Yes"], State: WRITTEN }, states: focus, story: ({ Shown, State }) => exampleOf("molecules-password-field", Shown === "Yes" ? "Shown" : "Hidden", State),
    root: ".input", props: [],
    tree: { name: "password-field", kind: "frame", wide: true, layers: [{ name: "words", kind: "text", at: "> .input-line", style: "Body" }, iconButton("show", "> .icon-button")] },
  },
  {
    key: "number-field", name: "Number field", level: "Molecules", about: "A number, with a button for one less and one for one more.",
    looks: { Theme, State: WRITTEN }, states: focus, story: ({ State }) => example("molecules-number-field", State),
    root: ".input", props: [text("Words", "2")],
    tree: { name: "number-field", kind: "frame", wide: true, layers: [line, { name: "buttons", kind: "frame", at: "> .input-ends", layers: [iconButton("less", "> .input-ends > :first-child"), iconButton("more", "> .input-ends > :last-child")] }] },
  },
  {
    key: "otp-digit", name: "OTP digit", level: "Atoms", about: "One box of a code.",
    looks: { Theme, State: WRITTEN }, states: focus, story: ({ State }) => example("molecules-otp-field", State),
    root: ".otp-field > .input", props: [text("Digit", "4")],
    tree: { name: "otp-digit", kind: "frame", layers: [{ name: "digit", kind: "text", prop: "Digit", style: "Body" }] },
  },
  {
    key: "otp-field", name: "OTP field", level: "Molecules", about: "A code that was sent to someone, a box for each digit.",
    looks: { Theme, State: ["Rest", "Invalid", "Disabled"] }, story: ({ State }) => example("molecules-otp-field", State),
    root: ".otp-field", props: [slot("Digits", "otp-digit")],
    tree: { name: "otp-field", kind: "frame", wide: true, layers: [{ name: "digits", kind: "slot", prop: "Digits", layers: ["4", "2", "0", "9", "1", "7"].map((digit, i) => copy(`digit ${i + 1}`, "otp-digit", same, { Digit: digit })) }] },
  },
  {
    key: "combobox", name: "Combobox", level: "Molecules", about: "One of many, found by typing. It opens the same list as a select.",
    looks: { Theme, State: WRITTEN }, states: focus, story: ({ State }) => (["Rest", "Focus"].includes(State) ? "molecules-combobox--chosen" : example("molecules-combobox", State)),
    root: ".input", props: [text("Words", "Lisbon")],
    tree: { name: "combobox", kind: "frame", wide: true, layers: [line, iconButton("arrow", "> .icon-button")] },
  },
  {
    key: "autocomplete", name: "Autocomplete", level: "Molecules", about: "A line to write anything in, with words that finish it. It opens the same list as a select.",
    looks: { Theme, State: WRITTEN }, states: focus, story: ({ State }) => example("molecules-autocomplete", State),
    root: ".input", props: [text("Words", "Tide table")],
    tree: { name: "autocomplete", kind: "frame", wide: true, layers: [{ name: "glass", kind: "shape", at: "> .input-start svg" }, line] },
  },
  {
    key: "field", name: "Field", level: "Molecules", about: "A name, help and what is wrong, round any one control.",
    looks: { Theme, State: ["Rest", "Invalid", "Disabled"] }, story: ({ State }) => example("molecules-field", State),
    root: ".field", props: [text("Label", "Name"), slot("Control", "input", "password-field", "number-field", "otp-field", "combobox", "autocomplete"), text("Help", "As it should appear on the invoice.")],
    tree: { name: "field", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .field-label", prop: "Label", style: "Strong" },
      { name: "control", kind: "slot", prop: "Control", layers: [input("Ada Lovelace", same)] },
      { name: "help", kind: "text", at: "> :is(.field-help:not(:has(+ .field-error)), .field-error)", prop: "Help", style: "Small" },
    ] },
  },
  {
    key: "checkbox", name: "Checkbox", level: "Atoms", about: "Yes or no, or some of what is under it.",
    looks: { Theme, Checked: ["Off", "On", "Some"], State: SET }, states: focus, story: ({ Checked, State }) => exampleOf("atoms-checkbox", Checked, State),
    root: ".checkbox", props: [text("Label", "Send me the news")],
    tree: { name: "checkbox", kind: "frame", layers: [
      { name: "box", kind: "frame", at: "> .checkbox-box", layers: [{ name: "mark", kind: "shape", at: "> .checkbox-box svg" }] },
      { name: "label", kind: "text", at: "> .checkbox-label", prop: "Label", style: "Body" },
    ] },
  },
  {
    key: "checkbox-group", name: "Checkbox group", level: "Molecules", about: "A few to tick.",
    looks: { Theme }, story: "atoms-checkbox--group", root: ".checkbox-group", props: [text("Label", "Tell me about"), slot("Checkboxes", "checkbox")],
    tree: { name: "checkbox-group", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .field-label", prop: "Label", style: "Strong" },
      { name: "checkboxes", kind: "slot", prop: "Checkboxes", layers: [checkbox("Comments", "On"), checkbox("Invoices"), checkbox("News")] },
    ] },
  },
  {
    key: "radio", name: "Radio", level: "Atoms", about: "One of a few.",
    looks: { Theme, Checked: ["Off", "On"], State: SET }, states: focus, story: ({ Checked, State }) => exampleOf("atoms-radio", Checked, State),
    root: ".radio", props: [text("Label", "By post")],
    tree: { name: "radio", kind: "frame", layers: [
      { name: "ring", kind: "frame", at: "> .radio-ring", layers: [{ name: "dot", kind: "frame", at: "> .radio-ring > .radio-dot" }] },
      { name: "label", kind: "text", at: "> .radio-label", prop: "Label", style: "Body" },
    ] },
  },
  {
    key: "radio-group", name: "Radio group", level: "Molecules", about: "A few to choose one from.",
    looks: { Theme }, story: "atoms-radio--group", root: ".radio-group", props: [text("Label", "Delivery"), slot("Radios", "radio")],
    tree: { name: "radio-group", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .field-label", prop: "Label", style: "Strong" },
      { name: "radios", kind: "slot", prop: "Radios", layers: ["By post", "By courier", "Collect from the shop"].map((label, i) => copy(label.toLowerCase(), "radio", { Checked: i ? "Off" : "On", ...rest }, { Label: label })) },
    ] },
  },
  {
    key: "switch", name: "Switch", level: "Atoms", about: "On or off, at once.",
    looks: { Theme, On: ["Off", "On"], State: SET }, states: focus, story: ({ On, State }) => exampleOf("atoms-switch", On, State),
    root: ".switch", props: [text("Label", "Notifications")],
    tree: { name: "switch", kind: "frame", layers: [
      { name: "track", kind: "frame", at: "> .switch-track", layers: [{ name: "thumb", kind: "frame", at: "> .switch-track > .switch-thumb" }] },
      { name: "label", kind: "text", at: "> .switch-label", prop: "Label", style: "Body" },
    ] },
  },
  slider("slider", "Slider", "A number to feel out rather than to type.", "One", ["thumb"], "40"),
  slider("range-slider", "Range slider", "A slider with two ends: from and to.", "Two", ["from", "to"], "20 – 70"),
  {
    key: "option", name: "Option", level: "Atoms", about: "One line of the list that a select, a combobox and an autocomplete open, and of a listbox.",
    looks: { Theme, Chosen: ["No", "Yes"], State: ["Rest", "Highlighted", "Disabled"] }, states: { Highlighted: ["hover"] },
    // An open list has the pointer on the chosen one, so that one is at rest only when the pointer is elsewhere.
    story: ({ Chosen, State }) => `molecules-select--${Chosen === "No" || State === "Highlighted" ? "open" : State === "Disabled" ? "gone" : "elsewhere"}`,
    root: ({ Chosen, State }) => (Chosen === "Yes" ? ".option[data-selected]" : State === "Disabled" ? ".option[data-disabled]" : ".option:not([data-selected], [data-disabled])"), props: [text("Label", "Greece")],
    tree: { name: "option", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .option-label", prop: "Label", style: "Body" },
      { name: "tick", kind: "shape", at: "> .option-tick > svg" },
    ] },
  },
  {
    key: "options", name: "Options", level: "Molecules", about: "The list that a select, a combobox and an autocomplete open.",
    looks: { Theme }, story: "molecules-select--open", root: ".options", props: [slot("Options", "option")],
    tree: { name: "options", kind: "frame", layers: [{ name: "options", kind: "slot", at: "> div", prop: "Options", layers: [
      copy("greece", "option", { Chosen: "No", ...rest }, { Label: "Greece" }),
      copy("portugal", "option", { Chosen: "Yes", State: "Highlighted" }, { Label: "Portugal" }),
      copy("iceland", "option", { Chosen: "No", ...rest }, { Label: "Iceland" }),
      copy("norway", "option", { Chosen: "No", State: "Disabled" }, { Label: "Norway" }),
    ] }] },
  },
  {
    key: "select", name: "Select", level: "Molecules", about: "One of many. Its list opens under it.",
    looks: { Theme, State: ["Rest", "Hover", "Focus", "Invalid", "Disabled"] }, states: hoverAndFocus,
    story: ({ State }) => (["Invalid", "Disabled"].includes(State) ? example("molecules-select", State) : "molecules-select--chosen"),
    root: ".field:has(> .select)", props: [text("Label", "Country"), text("Value", "Portugal")],
    tree: { name: "select", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .field-label", prop: "Label", style: "Strong" },
      { name: "button", kind: "frame", at: "> .select", layers: [{ name: "value", kind: "text", at: "> .select > .select-value", prop: "Value", style: "Body" }, arrow("> .select > .input-arrow")] },
    ] },
  },
  {
    key: "listbox", name: "Listbox", level: "Molecules", about: "A list to choose from that stays open.",
    looks: { Theme, State: ["Rest", "Disabled"] }, story: ({ State }) => example("molecules-listbox", State),
    root: ".field:has(> .listbox)", props: [text("Label", "When to sail"), slot("Options", "option")],
    tree: { name: "listbox", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .field-label", prop: "Label", style: "Strong" },
      { name: "options", kind: "slot", at: "> .listbox", prop: "Options", layers: [["Low tide", "No"], ["High tide", "Yes"], ["Slack water", "No"], ["Spring tide", "No"]].map(([label, Chosen], i) => ({
        ...copy(label.toLowerCase(), "option", ({ State }) => ({ Chosen, State: label === "Spring tide" && State === "Rest" ? "Disabled" : "Rest" }), { Label: label }), at: `.option:nth-child(${i + 1})`,
      })) },
    ] },
  },
  {
    key: "fieldset", name: "Fieldset", level: "Organisms", about: "Fields that belong together, under one name.",
    looks: { Theme }, story: "organisms-fieldset--rest", root: ".fieldset", props: [text("Legend", "Where the invoice goes"), slot("Fields", "field", "select", "checkbox-group", "radio-group")],
    tree: { name: "fieldset", kind: "frame", wide: true, layers: [
      { name: "legend", kind: "text", at: "> .fieldset-legend", prop: "Legend", style: "Title" },
      { name: "fields", kind: "slot", prop: "Fields", layers: [field("company", "Company", "Its full name, as registered.", input("Harbour Ltd")), field("email", "Email", "Someone who pays invoices.", input("accounts@harbour.example"))] },
    ] },
  },
  {
    key: "form", name: "Form", level: "Organisms", about: "Fields, and the button that sends them.",
    looks: { Theme }, story: "organisms-form--rest", root: ".form", props: [slot("Fields", "field", "fieldset", "select", "button")],
    tree: { name: "form", kind: "frame", wide: true, layers: [{ name: "fields", kind: "slot", prop: "Fields", layers: [
      field("name", "Name", "As it should appear on the invoice.", input("Ada Lovelace")),
      field("email", "Email", "Only for the receipt.", input("ada@example.com")),
      copy("send", "button", { Kind: "Primary", ...rest }, { Label: "Send" }),
    ] }] },
  },
];
