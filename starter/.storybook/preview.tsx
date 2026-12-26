import type { Preview } from "@storybook/react-vite";
import "../src/tokens.css";
import "../src/base.css";

const preview: Preview = {
  parameters: { layout: "centered" },
  globalTypes: { theme: { toolbar: { title: "Theme", items: ["light", "dark"], dynamicTitle: true } } },
  initialGlobals: { theme: "light" },
  decorators: [
    // What fills its place gets a place here: `parameters: { width }`.
    (Story, { globals, parameters }) => {
      document.documentElement.dataset.theme = globals.theme;
      return parameters.width ? <div style={{ width: `min(${parameters.width}, 100vw - 2rem)` }}><Story /></div> : <Story />;
    },
  ],
};
export default preview;
