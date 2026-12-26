// The starter's Storybook as built, opened without a server.
import type { Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The starter's own folder. */
export const starter = fileURLToPath(new URL("../starter/", import.meta.url));
const built = `${starter}storybook-static/`;
if (!existsSync(`${built}index.json`)) throw new Error("The starter's Storybook isn't built. Run: npm run build");
const entries: { id: string; type: string }[] = Object.values(JSON.parse(readFileSync(`${built}index.json`, "utf8")).entries);

/** The names of its examples. */
export const stories = entries.filter((e) => e.type === "story").map((e) => e.id);

/** Shows one of them, and waits until it is there. */
export async function show(page: Page, id: string, theme = "light") {
  await page.route("http://starter.test/**", (route) => {
    const file = built + new URL(route.request().url()).pathname.slice(1);
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  await page.goto(`http://starter.test/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`);
  await page.waitForFunction(() => (globalThis as unknown as { __STORYBOOK_ADDONS_CHANNEL__?: { last(name: string): unknown } }).__STORYBOOK_ADDONS_CHANNEL__?.last("storyRendered"));
}
