import { fileURLToPath } from "node:url";
import actions from "./parts/actions.mjs";
import forms from "./parts/forms.mjs";
import menus from "./parts/menus.mjs";
import overThePage from "./parts/over-the-page.mjs";
import showing from "./parts/showing.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

export default {
  project: "starter", // your own name goes here, before the first drawing you want to keep
  version: "0.1.1",
  folder: here(".."),
  source: ["src", "stories"],
  storybook: here("../storybook-static"),
  build: "npm run build-storybook",
  dark: { attribute: "data-theme", on: "dark" },
  ground: { paper: "paper", ink: "ink" },
  out: here("kit"),
  parts: [...actions, ...forms, ...menus, ...overThePage, ...showing],
  // In use, light beside dark: change a colour, and see it in all of them.
  examples: [
    { key: "navigation-menu", name: "Navigation menu", of: "navigation-menu" },
    { key: "form", name: "Form", of: "form" },
    { key: "tabs", name: "Tabs", of: "tabs" },
    { key: "alert-dialog", name: "Alert dialog", of: "alert-dialog" },
    { key: "toast", name: "Toast", of: "toast", look: { Kind: "Plain" } },
  ],
};
