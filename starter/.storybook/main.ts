import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../stories/*.stories.tsx"],
  framework: { name: "@storybook/react-vite", options: {} },
  storySorts: [{ order: ["Start", "Actions", "Forms", "Menus", "Over the page", "Showing"] }],
  core: { disableTelemetry: true },
};
export default config;
