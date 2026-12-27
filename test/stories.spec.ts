// Every example of the starter, light and dark: an accessibility check finds nothing in it, and the browser nothing to complain about.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { show, starter, stories } from "./starter.ts";

const read = (file: string) => readFileSync(starter + file, "utf8");

test("every element of Base UI is here, and every part on the first page", () => {
  // What it has beside its elements: what they are made with, and two that say how a whole page is to be read.
  const helpers = ["csp-provider", "direction-provider", "merge-props", "types", "unstable-use-media-query", "use-render"];
  const elements = Object.keys(JSON.parse(read("node_modules/@base-ui/react/package.json")).exports)
    .map((name) => name.replace(/^\.\/?/, ""))
    .filter((name) => name && name !== "package.json" && !name.startsWith("internals/") && !helpers.includes(name));
  const parts = readdirSync(`${starter}src`, { recursive: true, encoding: "utf8" }).filter((file) => file.includes("/") && file.endsWith(".tsx"));
  const code = parts.map((file) => read(`src/${file}`)).join("\n");
  expect(elements.filter((name) => !code.includes(`"@base-ui/react/${name}"`))).toEqual([]);
  expect(read("README.md")).toContain(`all ${elements.length} of them`);

  const first = read("stories/start.stories.tsx");
  const folders = [...new Set(parts.map((file) => dirname(file)))];
  expect(folders.length).toBeGreaterThan(30);
  expect(folders.filter((name) => !first.includes(`"../src/${name}/`) || !existsSync(`${starter}stories/${name}.stories.tsx`))).toEqual([]);
});

test("it opens on the page that shows every part, and the groups come as the README names them", () => {
  expect(stories[0]).toBe("start--all-together");
  const named = [...read("README.md").matchAll(/^- \*\*(.+):\*\* /gm)].map(([, group]) => group.toLowerCase().replaceAll(" ", "-"));
  expect(named).toEqual(["atoms", "molecules", "organisms"]);
  const groups = [...new Set(stories.map((id) => ["start", ...named].find((g) => id.startsWith(`${g}-`)) ?? id))];
  expect(groups).toEqual(["start", ...named]);
});

test("the first page has the whole height, and the others their controls under them", async ({ page }) => {
  await page.route("http://starter.test/**", (route) => {
    const file = `${starter}storybook-static${new URL(route.request().url()).pathname.replace(/\/$/, "/index.html")}`;
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  const shown = async (id: string) => {
    await page.goto(`http://starter.test/?path=/story/${id}`);
    await expect(page.locator("#storybook-preview-iframe")).toBeVisible();
    await expect(page.locator("iframe#storybook-preview-iframe").contentFrame().locator("#storybook-root > *").first()).toBeVisible();
    return page.locator("#storybook-panel-root");
  };
  await expect(await shown(stories.find((id) => id.startsWith("atoms-button--"))!)).toBeVisible();
  for (const id of stories.filter((id) => id.startsWith("start--"))) await expect(await shown(id)).toBeHidden();
});

for (const theme of ["light", "dark"]) {
  for (const id of stories) {
    test(`${id}, ${theme}`, async ({ page }) => {
      const wrong: string[] = [];
      page.on("console", (m) => void (/^(error|warning)$/.test(m.type()) && wrong.push(m.text())));
      page.on("pageerror", (e) => void wrong.push(e.message));
      await show(page, id, theme);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      // Base UI's own guards round what is open: hidden, and able to take the focus so that they can send it on at once.
      const check = new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("[data-base-ui-focus-guard]");
      // An alert reads an urgent toast out, which is hidden itself until the keyboard comes to it. works.spec.ts sees to that.
      if (id === "molecules-toast--error") check.disableRules("aria-hidden-focus");
      const { violations } = await check.analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} (${n.any[0]?.message ?? n.all[0]?.message ?? v.help})`).join("; ")}`)).toEqual([]);
      expect(wrong).toEqual([]);
    });
  }
}
