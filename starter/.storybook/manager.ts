import { addons } from "storybook/manager-api";

// A whole page has no controls to show, so it gets the whole height.
addons.setConfig({ layoutCustomisations: { showPanel: ({ storyId }, otherwise) => (storyId?.startsWith("start--") ? false : otherwise) } });
