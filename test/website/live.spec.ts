// What a visitor does on the website.
import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileAt } from "../../website/files.ts";
import { at, expect, site, test, token, wakeAll } from "./site.ts";

const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied?: string }).copied);

test.beforeEach(({ page }) => page.setViewportSize({ width: 1440, height: 900 }));

test("a part is chosen by its name, and stays on the side it is seen from", async ({ page }) => {
  await page.goto(at(""));
  await page.getByRole("tab", { name: "Select", exact: true }).click();
  await expect(page.locator(".stage").getByRole("combobox")).toBeVisible();
  await page.getByRole("tab", { name: "Code", exact: true }).click();
  await expect(page.locator(".code")).toContainText('from "./select/Select"');
  await page.locator(".code").getByRole("button", { name: "Copy" }).click();
  expect(await copied(page)).toContain("<Select");
  // The arrows go through the names.
  await page.getByRole("tab", { name: "Select", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".code")).toContainText('from "./combobox/Combobox"');
  await page.getByRole("tab", { name: "Figma", exact: true }).click();
  const picture = page.getByRole("img", { name: /^Combobox in Figma/ });
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth > i.width))).toBe(true);
  await expect(page.getByRole("link", { name: "More on combobox" })).toHaveAttribute("href", "/nostos/combobox/");
});

test("the line between code and Figma moves by its buttons, by keys and by hand", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(at(""));
  const grip = page.getByRole("slider", { name: "Where code ends and Figma begins" }), stands = (n: number) => expect(grip).toHaveAttribute("aria-valuenow", String(n));
  await wakeAll(page);
  await stands(50);
  await press(page, "Code"); await stands(100);
  await press(page, "Figma"); await stands(0);
  await grip.focus();
  await page.keyboard.press("PageUp"); await stands(25);
  await page.keyboard.press("ArrowLeft"); await stands(20);
  await page.keyboard.press("End"); await stands(100);
  const stage = (await page.locator(".slide").boundingBox())!, from = (await grip.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + stage.width * 0.3, stage.y + 40, { steps: 5 });
  await page.mouse.up();
  await stands(30);
  // Each name stands on the part it names.
  const off = await page.evaluate(() => { const box = (e: Element) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }, marks = [...document.querySelectorAll(".in-figma > div")]; return [...document.querySelectorAll(".slide-part")].filter((e) => e.checkVisibility()).map((e, i) => Math.max(...box(e.firstElementChild!).map((v, j) => Math.abs(v - box(marks[i])[j])))); });
  expect(Math.max(...off)).toBeLessThan(1);
});

test("every token can be changed in the bar, is copied as it is, and comes back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(at("tokens/"));
  await wakeAll(page);
  const names = site.tokens.map((t) => t.css), all = () => page.evaluate((n) => n.map((x) => getComputedStyle(document.documentElement).getPropertyValue(x).trim()), names), was = await all();
  const wells = { Accent: "#ffb000", Ground: "#f7f3ea", Text: "#102030", "Quiet text": "#506070", Lines: "#d8d0c0", Edges: "#807868", Errors: "#a01010", Focus: "#1050e0" };
  for (const name of ["Colours", "Type", "Space", "Shape", "Motion"]) {
    await press(page, new RegExp(`^${name}`));
    const panel = page.getByRole("dialog", { name });
    await expect(panel).toBeInViewport({ ratio: 1 });
    if (name === "Colours") for (const [well, hex] of Object.entries(wells)) await panel.getByRole("textbox", { name: `${well}, code`, exact: true }).fill(hex);
    for (const slider of await panel.getByRole("slider").all()) await slider.press("End");
    if (name === "Motion") await panel.getByRole("button", { name: "Spring" }).click();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page.getByRole("button", { name: new RegExp(`^${name}`) })).toBeFocused();
  }
  await page.getByRole("combobox", { name: "Font" }).fill("Lora");
  await page.getByRole("option", { name: "Lora" }).click();
  const now = await all();
  expect(names.filter((_, i) => now[i] === was[i])).toEqual([]);
  // The page with their names tells their new values.
  for (const name of ["--space-4", "--time-slow", "--font"]) await expect(page.locator(`[data-value="${name.slice(2)}"]`)).toHaveText(now[names.indexOf(name)]);
  await press(page, /^Copy \d+ lines$/);
  await expect(page.getByText("Your look is copied")).toBeVisible();
  await expect(page.getByText(/add Lora to your project/)).toBeVisible();
  const light = (await copied(page))!.split('[data-theme="dark"]')[0];
  expect(names.filter((name, i) => !light.includes(`${name}: ${now[i]};`))).toEqual([]);
  await press(page, "Reset");
  expect(await all()).toEqual(was);
  await press(page, "Copy tokens");
  expect(await copied(page)).toBe(readFileSync(new URL("../../starter/src/tokens.css", import.meta.url), "utf8"));
});

test("the commands to begin with are copied as they are typed", async ({ page }) => {
  await page.goto(at("#how"));
  await expect(page.getByRole("heading", { name: "How to use it" })).toBeInViewport();
  await page.locator(".command").getByRole("button", { name: "Copy" }).click();
  await expect.poll(() => copied(page)).toBe('git init\ngit add .\ngit commit -m "My own copy"\nnpm install\nnpx playwright install chromium\nnpm run storybook');
});

test("a look is kept, and is there before the next page is seen", async ({ page }) => {
  await page.goto(at(""));
  await press(page, "Dark");
  await page.getByRole("radio", { name: "Fig" }).click();
  await expect.poll(() => token(page, "--accent")).toBe("#eaa3d6");
  // Even when no script of the page ever comes.
  await page.context().route("**/assets/*.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  const other = await page.context().newPage();
  await other.goto(at("dialog/"));
  expect([await token(other, "--accent"), await other.locator("html").getAttribute("data-theme")]).toEqual(["#eaa3d6", "dark"]);
  await other.close();
});
test("what is changed in one window changes in the others, and on the page gone back to", async ({ page }) => {
  await page.goto(at(""));
  await wakeAll(page);
  const other = await page.context().newPage();
  await other.goto(at("button/"));
  await other.getByRole("button", { name: "Ink", exact: true }).click();
  await expect.poll(() => token(page, "--radius-2")).toBe("0");
  await other.close();
  await page.goto(at("menu/"));
  await press(page, "Soft");
  await expect.poll(() => token(page, "--radius-2")).not.toBe("0");
  await page.goBack();
  await expect(page.getByRole("button", { name: "Soft", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await token(page, "--radius-2")).not.toBe("0");
});
test("a broken memory, or another version's, is no look at all", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("nostos-look", '{"base":"__proto__","colour":7,"corners":"9","light":[1]}'); localStorage.setItem("nostos-worn", '{"v":"old","theme":"dark","css":":root{--accent:red}"}'); });
  await page.goto(at(""));
  await wakeAll(page);
  expect([await token(page, "--accent"), await page.locator("html").getAttribute("data-theme")]).toEqual(["#1c1c1a", "light"]);
  await expect(page.getByRole("button", { name: "Copy tokens" })).toBeVisible();
});

test("what is pressed before its script has come happens once it has", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "It holds a page back that has a script on its way, so nothing can be pressed there yet.");
  let go = () => {};
  const held = new Promise<void>((r) => { go = r; });
  await page.context().route("**/assets/hydrate*.js", async (route) => { await held; await route.fallback(); });
  await page.goto(at(""));
  await press(page, "Dark");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  go();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("on a phone the bar waits behind one button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(at(""));
  const open = page.getByRole("button", { name: "Make it yours" });
  await expect(page.getByRole("group", { name: "Look" })).toBeHidden();
  await open.click();
  await page.getByRole("button", { name: "Soft", exact: true }).click();
  await expect.poll(() => token(page, "--radius-2")).not.toBe("0.5rem");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("group", { name: "Look" })).toBeHidden();
  await expect(open).toBeFocused();
});

test("with everything at its largest, each page still fits the smallest phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => localStorage.setItem("nostos-look", JSON.stringify({ unit: 6, text: 18, title: 32, control: 12, lines: 1.8, mark: 24, type: "mono" })));
  for (const path of ["", "tokens/", "number-field/", "toolbar/"]) {
    await page.goto(at(path));
    await wakeAll(page);
    expect(await token(page, "--space-1")).toBe("0.375rem");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
  }
});

test("the film begins once it is seen, stops at the button, and waits where less motion is asked for", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Whether the others have the film's format is up to the computer.");
  await page.goto(at(""));
  await page.locator(".film").scrollIntoViewIfNeeded();
  await press(page, "Pause the film");
  await expect(page.getByRole("button", { name: "Play the film" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.locator(".film").scrollIntoViewIfNeeded();
  await wakeAll(page);
  await page.waitForTimeout(500);
  await expect(page.getByRole("button", { name: "Play the film" })).toBeVisible();
});

test("nothing is asked of anyone else, and the first script is small", async ({ page, asked }) => {
  await page.goto(at(""));
  await page.waitForLoadState("networkidle");
  expect(asked.filter((a) => !a.startsWith("/nostos/"))).toEqual([]);
  const packed = [...new Set(asked)].filter((a) => a.endsWith(".js")).reduce((sum, a) => sum + gzipSync(readFileSync(fileAt(a)!.file)).length, 0);
  console.log(`first load: ${(packed / 1000).toFixed(1)} kB of script`);
  expect(packed).toBeLessThan(LIMIT);
});
/** In bytes, packed: what the first page needs before anything is pressed. */
const LIMIT = 200_000;
