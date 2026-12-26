import { addons } from "storybook/manager-api";

// The first page has no controls to show, so it gets the whole height.
addons.setConfig({ layoutCustomisations: { showPanel: ({ storyId }, otherwise) => (storyId === "start--all-together" ? false : otherwise) } });
