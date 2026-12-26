import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../stories/*.stories.tsx"],
  framework: { name: "@storybook/react-vite", options: {} },
  storySorts: [{ order: ["Start", "Actions", "Forms", "Menus", "Over the page", "Showing"] }],
  // Nothing beside the parts: no to-do list, no news of Storybook itself.
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  features: { sidebarOnboardingChecklist: false },
};
export default config;
