// Every page of the website, in every kind of browser.
import { AxeBuilder } from "@axe-core/playwright";
import { readdirSync, readFileSync } from "node:fs";
import { BASE, ORIGIN } from "../../website/address.ts";
import { dist, fileAt } from "../../website/files.ts";
import { expect, at, paths, site, test, wakeAll } from "./site.ts";

for (const path of [...paths, "404.html"]) test(`${path || "the first page"} comes alive as it was drawn, and fits`, async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(at(path));
    await wakeAll(page);
    const faults = await page.evaluate(() => {
      const out: string[] = [], root = document.documentElement, ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      if (root.scrollWidth > root.clientWidth) out.push(`the page is ${root.scrollWidth} wide in ${root.clientWidth}`);
      out.push(...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `twice: ${id}`));
      const heads = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((h) => h.checkVisibility() && !h.closest("[aria-hidden=true]")).map((h) => Number(h.tagName[1]));
      if (heads.filter((h) => h === 1).length !== 1) out.push(`${heads.filter((h) => h === 1).length} titles`);
      heads.forEach((h, i) => { if (i && h > heads[i - 1] + 1) out.push(`a heading goes from ${heads[i - 1]} to ${h}`); });
      for (const e of document.querySelectorAll<HTMLElement>("a, button, input, [role=slider]")) {
        if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.tabIndex < 0 || e.closest("[inert], .checkbox, .radio, .switch")) continue;
        // A link in a sentence is as high as its line.
        if (e.tagName === "A" && [...e.closest("p, div, dd")!.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())) continue;
        const r = (e.closest("label, .slider") ?? e).getBoundingClientRect();
        if (r.width && Math.min(r.width, r.height) < 23.5) out.push(`small: ${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30)}, ${r.width} × ${r.height}`);
      }
      return out;
    });
    expect(faults, `at ${width}`).toEqual([]);
    if (browserName !== "chromium") continue;
    for (const theme of ["Light", "Dark"]) {
      if (theme === "Dark") await page.getByRole("button", { name: "Dark", exact: true }).click();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      // An example that stands there twice, once disabled, has its names twice.
      const twice = (id: string, target: string) => id === "landmark-unique" && page.locator(`.cells ${target}`).count();
      const said = await Promise.all(violations.flatMap((v) => v.nodes.map(async (n) => (await twice(v.id, String(n.target[0])) ? [] : [`${v.id}: ${n.target.join(" ")}`]))));
      expect(said.flat(), `${theme} at ${width}`).toEqual([]);
    }
    await page.evaluate(() => localStorage.clear());
  }
});

test("an address with nothing at it says so in Nostos' own words, and leads to every part", async ({ page, complaints }) => {
  expect((await page.goto(at("nope/deeper/")))!.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "There is nothing here" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "The tokens and all the parts" }).getByRole("link")).toHaveCount(site.families.length + site.numbers.parts);
  // It isn't a page of its own: nobody should find it by searching.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator('link[rel="canonical"], meta[property="og:url"]')).toHaveCount(0);
  await page.getByRole("link", { name: "Dialog", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dialog" })).toBeVisible();
  // The one thing the browser may say is that the address has nothing at it.
  for (const said of complaints) expect(said).toContain("404");
  complaints.length = 0;
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("every part can be reached, seen and read about", async ({ page }) => {
    await page.goto(at(""));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".make, .names, .slide-top").filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "The tokens and all the parts" }).getByRole("link")).toHaveCount(site.families.length + site.numbers.parts);
    await page.getByRole("link", { name: "Select", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Select" })).toBeVisible();
    await expect(page.locator(".stage").getByRole("combobox")).toBeVisible();
    // What needs a script isn't offered. What it would show is there.
    await expect(page.locator(".stage [role=tab]").filter({ visible: true })).toHaveCount(0);
    await expect(page.locator("main pre")).toContainText('from "./select/Select"');
    await expect(page.getByRole("img", { name: /^Select in Figma/ })).toBeVisible();
  });
});

test("every address on every page leads somewhere, and every page says what it is", ({ browserName }) => {
  test.skip(browserName !== "chromium", "The pages are the same files for all.");
  const html = Object.fromEntries(paths.map((path) => [BASE + path, readFileSync(`${dist}${path}index.html`, "utf8")])), wrong: string[] = [], titles = new Set<string>(), abouts = new Set<string>();
  for (const [here, page] of Object.entries(html)) {
    titles.add(/<title>([^<]+)/.exec(page)![1]); abouts.add(/<meta name="description" content="([^"]+)"/.exec(page)![1]);
    if (!page.includes(`<link rel="canonical" href="${ORIGIN}${here}"/>`)) wrong.push(`${here} doesn't name itself`);
    for (const [, address] of page.matchAll(/ (?:href|src|srcSet|content)="((?:https:|\/|#)[^"]*)"/g)) {
      const url = new URL(address.replaceAll("&amp;", "&"), ORIGIN + here);
      if (url.origin !== ORIGIN || !url.pathname.startsWith(BASE)) continue; // The portfolio, GitHub and Base UI.
      if (!fileAt(url.pathname)) wrong.push(`${here} → ${address}`);
      if (url.hash && !madeUp.has(url.hash) && !(html[url.pathname] ?? "").includes(` id="${url.hash.slice(1)}"`)) wrong.push(`${here} → ${address}: nothing has that name`);
      const story = url.searchParams.get("path")?.replace("/story/", "");
      if (story && !stories.has(story)) wrong.push(`${here} → ${story}: not in the Storybook`);
    }
  }
  expect(wrong).toEqual([]);
  expect([titles.size, abouts.size]).toEqual([paths.length, paths.length]);
});
/** Where the links in the examples lead: they are there to look at. */
const madeUp = new Set(["starter/stories", "website/examples"].flatMap((folder) => { const at = new URL(`../../${folder}/`, import.meta.url); return readdirSync(at).flatMap((file) => readFileSync(new URL(file, at), "utf8").match(/#[a-z][a-z-]+(?=")/g) ?? []); }));
const stories = new Set(Object.keys(JSON.parse(readFileSync(`${dist}storybook/index.json`, "utf8")).entries));
