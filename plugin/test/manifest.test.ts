import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("../manifest.json", import.meta.url)), "utf8"));

// Figma gave Nostos this ID when it was sent to the Community. Under another one, an update would be another plugin.
test("the plugin has the ID that Figma gave it", () => {
  expect(manifest.id).toBe("1719186405552395545");
});

// The plugin's page says that it can't send anything.
test("the plugin asks for no network access", () => {
  expect(manifest.networkAccess).toEqual({ allowedDomains: ["none"] });
});
