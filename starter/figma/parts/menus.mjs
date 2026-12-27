// Menus and moving about.
import { copy, hoverAndFocus, rest, separator, slot, text, Theme } from "./shared.mjs";

export default [
  {
    key: "tab", name: "Tab", level: "Atoms", about: "One of the names above a panel.",
    looks: { Theme, Active: ["Yes", "No"], State: ["Rest", "Hover", "Focus"] }, states: hoverAndFocus, story: "molecules-tabs--rest",
    // There is nothing to press in the one that is open.
    same: [{ Active: "Yes", State: "Hover" }],
    root: ({ Active }) => (Active === "Yes" ? ".tab[data-active]" : ".tab:not([data-active])"), props: [text("Label", "Plans")],
    tree: { name: "tab", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: "Body" }] },
  },
  {
    key: "tabs", name: "Tabs", level: "Molecules", about: "A few panels in one place.",
    looks: { Theme }, story: "molecules-tabs--rest", root: ".tabs", props: [slot("Tabs", "tab"), slot("Panel")],
    tree: { name: "tabs", kind: "frame", wide: true, layers: [
      { name: "list", kind: "slot", at: "> .tab-list", prop: "Tabs", layers: [
        copy("plans", "tab", { Active: "Yes", State: "Rest" }, { Label: "Plans" }),
        copy("invoices", "tab", { Active: "No", State: "Rest" }, { Label: "Invoices" }),
        copy("cards", "tab", { Active: "No", State: "Rest" }, { Label: "Cards" }),
      ] },
      { name: "panel", kind: "slot", at: "> .tab-panel:not([hidden])", prop: "Panel", layers: [{ name: "words", kind: "text", at: "> .tab-panel:not([hidden])", style: "Body" }] },
    ] },
  },
  {
    key: "menu-item", name: "Menu item", level: "Atoms", about: "One thing a menu does.",
    looks: { Theme, State: ["Rest", "Highlighted", "Disabled"] }, states: { Highlighted: ["hover"] }, story: "molecules-menu--open",
    root: ({ State }) => (State === "Disabled" ? ".menu-item[data-disabled]" : ".menu-item:not([data-disabled])"), props: [text("Label", "New"), text("Keys", "⌘N")],
    tree: { name: "menu-item", kind: "frame", wide: true, layers: [
      { name: "label", kind: "text", at: "> .menu-item-label", prop: "Label", style: "Body" },
      { name: "keys", kind: "text", at: "> .menu-item-keys", prop: "Keys", style: "Small" },
    ] },
  },
  {
    key: "menu", name: "Menu", level: "Molecules", about: "What a button opens.",
    looks: { Theme }, story: "molecules-menu--open", root: ".menu", props: [slot("Items", "menu-item")],
    tree: { name: "menu", kind: "frame", layers: [{ name: "items", kind: "slot", prop: "Items", layers: [
      copy("new", "menu-item", { State: "Rest" }, { Label: "New", Keys: "⌘N" }),
      copy("duplicate", "menu-item", { State: "Rest" }, { Label: "Duplicate", Keys: "⌘D" }),
      { name: "line", kind: "frame", at: "> .menu-line", layers: [separator("separator", "Horizontal", "> .menu-line > i")] },
      copy("delete", "menu-item", { State: "Disabled" }, { Label: "Delete", Keys: "⌘⌫" }),
    ] }] },
  },
  {
    key: "menubar-item", name: "Menubar item", level: "Atoms", about: "The name of a menu in a menubar. Under it opens a Menu, as it does under a right click.",
    looks: { Theme, State: ["Rest", "Hover", "Focus", "Disabled"] }, states: hoverAndFocus, story: "molecules-menubar--rest",
    root: ({ State }) => (State === "Disabled" ? ".menubar-item[data-disabled]" : ".menubar-item:not([data-disabled])"), props: [text("Label", "File")],
    tree: { name: "menubar-item", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: "Body" }] },
  },
  {
    key: "menubar", name: "Menubar", level: "Molecules", about: "The menus of a whole tool, side by side.",
    looks: { Theme }, story: "molecules-menubar--rest", root: ".menubar", props: [slot("Items", "menubar-item")],
    tree: { name: "menubar", kind: "frame", layers: [{ name: "items", kind: "slot", prop: "Items", layers: [
      copy("file", "menubar-item", rest, { Label: "File" }), copy("edit", "menubar-item", rest, { Label: "Edit" }), copy("view", "menubar-item", { State: "Disabled" }, { Label: "View" }),
    ] }] },
  },
  {
    key: "navigation-link", name: "Navigation link", level: "Atoms", about: "A page, in the bar of a site. Active is the one that is open.",
    looks: { Theme, Active: ["No", "Yes"], State: ["Rest", "Hover", "Focus"] }, states: hoverAndFocus, story: "organisms-navigation-menu--rest",
    root: ({ Active }) => (Active === "Yes" ? "a.navigation-link[data-active]" : "a.navigation-link:not([data-active])"), props: [text("Label", "Prices")],
    tree: { name: "navigation-link", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: ({ Active }) => (Active === "Yes" ? "Strong" : "Body") }] },
  },
  {
    key: "navigation-group", name: "Navigation group", level: "Atoms", about: "A few pages under one name, in the bar of a site. Under it opens a Navigation panel.",
    looks: { Theme, State: ["Rest", "Hover", "Focus"] }, states: hoverAndFocus, story: "organisms-navigation-menu--rest", root: "button.navigation-link", props: [text("Label", "Guides")],
    tree: { name: "navigation-group", kind: "frame", layers: [{ name: "label", kind: "text", prop: "Label", style: "Body" }, { name: "arrow", kind: "shape", at: "> svg" }] },
  },
  {
    key: "navigation-menu", name: "Navigation menu", level: "Organisms", about: "The pages of a site, in a bar.",
    looks: { Theme }, story: "organisms-navigation-menu--rest", root: ".navigation", props: [slot("Pages", "navigation-link", "navigation-group")],
    tree: { name: "navigation-menu", kind: "frame", layers: [{ name: "pages", kind: "slot", prop: "Pages", layers: [
      copy("prices", "navigation-link", { Active: "Yes", ...rest }, { Label: "Prices" }), copy("guides", "navigation-group", rest, { Label: "Guides" }), copy("help", "navigation-link", { Active: "No", ...rest }, { Label: "Help" }),
    ] }] },
  },
  {
    key: "navigation-page", name: "Navigation page", level: "Molecules", about: "A page in a Navigation panel, with a few words about it.",
    looks: { Theme, State: ["Rest", "Hover", "Focus"] }, states: hoverAndFocus, story: "organisms-navigation-menu--open", root: ".navigation-page",
    props: [text("Title", "First invoice"), text("Text", "From your name to the first payment.")],
    tree: { name: "navigation-page", kind: "frame", wide: true, layers: [
      { name: "title", kind: "text", at: "> .navigation-page-title", prop: "Title", style: "Strong" },
      { name: "text", kind: "text", at: "> .navigation-page-text", prop: "Text", style: "Body" },
    ] },
  },
  {
    key: "navigation-panel", name: "Navigation panel", level: "Organisms", about: "The pages under a Navigation group.",
    looks: { Theme }, story: "organisms-navigation-menu--open", root: ".navigation-panel", props: [slot("Pages", "navigation-page")],
    tree: { name: "navigation-panel", kind: "frame", layers: [{ name: "pages", kind: "slot", at: ".navigation-pages", prop: "Pages", layers: [
      copy("first", "navigation-page", rest, { Title: "First invoice", Text: "From your name to the first payment." }),
      copy("late", "navigation-page", rest, { Title: "Late payments", Text: "What to send, and when to send it." }),
      copy("taxes", "navigation-page", rest, { Title: "Taxes", Text: "What goes on an invoice in your country." }),
    ] }] },
  },
];
