// The website as built, opened without a server.
import { expect, test as base, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { BASE, ORIGIN } from "../../website/address.ts";
import { dist, fileAt } from "../../website/files.ts";
import { read } from "../../website/parts.ts";

if (!existsSync(`${dist}index.html`)) throw new Error("The website isn't built. Run: npm run build && npm run build:website");
export const site = read();
export const paths = ["", ...site.parts.map((p) => `${p.slug}/`), "tokens/"];
export const at = (path: string) => ORIGIN + BASE + path;

/** Gives the built files at the website's own address, in pieces where a film asks for them, and nothing from anywhere else. */
export async function serve(page: Page, asked: string[] = []) {
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    // Pictures the browser makes for itself.
    if (url.protocol === "blob:") return route.continue();
    const found = url.origin === ORIGIN ? fileAt(url.pathname) : undefined;
    asked.push(url.origin === ORIGIN ? url.pathname : url.href);
    if (!found) return route.fulfill({ status: 404, ...(route.request().resourceType() === "document" ? { path: `${dist}404.html`, contentType: "text/html; charset=utf-8" } : {}) });
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
    if (!range) return route.fulfill({ path: found.file, contentType: found.type, headers: { "accept-ranges": "bytes" } });
    const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), found.size - 1) : found.size - 1;
    return route.fulfill({ status: 206, contentType: found.type, headers: { "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${found.size}` }, body: readFileSync(found.file).subarray(start, end + 1) });
  });
}
/** Goes to everything that comes to life when it is near, and waits there until it has. */
export async function wakeAll(page: Page) {
  const asleep = page.locator("[data-live]:not([data-on])");
  while (await asleep.count()) {
    const id = await asleep.first().getAttribute("data-id", { timeout: 1000 }).catch(() => null), piece = page.locator(`[data-id="${id}"]`);
    if (!id) continue;
    await piece.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(piece).toHaveAttribute("data-on");
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
}
export const token = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

/** A page of the website that must stay quiet: whatever it complains of fails the test. What was copied is kept in `window.copied`. */
export const test = base.extend<{ page: Page; asked: string[]; complaints: string[] }>({
  /* eslint-disable no-empty-pattern -- Playwright reads from this what each needs: nothing. */
  asked: async ({}, run) => { await run([]); },
  complaints: async ({}, run) => { await run([]); },
  /* eslint-enable no-empty-pattern */
  page: async ({ page, asked, complaints }, run) => {
    await serve(page, asked);
    const listen = (p: Page) => {
      // Firefox has advice for whatever follows what it belongs to, as Base UI's popovers do.
      p.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !m.text().includes("scroll-linked positioning effect")) complaints.push(m.text()); });
      p.on("pageerror", (e) => complaints.push(String(e)));
      p.on("response", (r) => { if (r.status() >= 400) complaints.push(`${r.status()} ${r.url()}`); });
    };
    page.context().on("page", listen); listen(page);
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: (text: string) => { (window as unknown as { copied: string }).copied = text; return Promise.resolve(); } }, configurable: true }));
    await run(page);
    expect(complaints).toEqual([]);
  },
});
export { expect };
