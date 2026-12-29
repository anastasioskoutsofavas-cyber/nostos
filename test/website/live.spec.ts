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
  await expect(page.getByRole("link", { name: "See the combobox page" })).toHaveAttribute("href", "/nostos/combobox/");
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

for (const [part, opens] of [["dialog", "dialog"], ["alert-dialog", "alertdialog"], ["popover", "dialog"], ["menu", "menu"]] as const) test(`${part}: pressed before its script has come, it opens once it has`, async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "It holds a page back that has a script on its way, so nothing can be pressed there yet.");
  let go = () => {};
  const held = new Promise<void>((r) => { go = r; });
  await page.context().route("**/assets/hydrate*.js", async (route) => { await held; await route.fallback(); });
  await page.goto(at(`${part}/`));
  await page.locator(".stage [aria-haspopup]").first().click();
  await expect(page.getByRole(opens)).toHaveCount(0);
  go();
  await expect(page.getByRole(opens)).toBeVisible();
  // Once, and not opened and closed again.
  await page.waitForTimeout(500);
  await expect(page.getByRole(opens)).toBeVisible();
});

test("on a phone the Storybook and the code are at hand under every page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["", "dialog/"]) {
    await page.goto(at(path));
    for (const [name, address] of [["Storybook", "/nostos/storybook/"], ["GitHub", "https://github.com/anastasioskoutsofavas-cyber/nostos"]] as const) {
      const link = page.getByRole("contentinfo").getByRole("link", { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", address);
    }
  }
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

test("the list goes from the tokens to the organisms, on the first page and beside a part", async ({ page }) => {
  const levels = ["Tokens", "Atoms", "Molecules", "Organisms"];
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(at(""));
  expect(await page.locator(".names b").allTextContents()).toEqual(levels);
  const tops = await page.locator(".names .name").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().bottom));
  expect(Math.max(...tops), "all of it can be seen over the bar").toBeLessThan(840);
  await page.goto(at("toolbar/"));
  const beside = page.getByRole("navigation", { name: "The tokens and all the parts" });
  expect(await beside.getByRole("heading").allTextContents()).toEqual(levels);
  await beside.getByRole("link", { name: "Motion" }).click();
  await expect(page).toHaveURL(at("tokens/#motion"));
  await expect(page.getByRole("heading", { name: "Motion" })).toBeInViewport();
});

test("a family of tokens is seen at work, in code and as Figma has it, and follows the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(at(""));
  await page.getByRole("tab", { name: "Colours" }).click();
  const stage = page.locator(".chosen");
  await expect(stage.locator(".specimens > li")).toHaveCount(13);
  await expect(stage.locator(".specimens > li", { hasText: /^--accent#/ })).toHaveText("--accent#1c1c1a");
  await page.getByRole("radio", { name: "Aegean" }).click();
  await expect(stage.locator(".specimens > li", { hasText: /^--accent#/ })).toHaveText("--accent#0b4aa9");
  await stage.getByRole("tab", { name: "Code" }).click();
  await expect(stage.locator("pre")).toContainText("--accent: #0b4aa9;");
  await expect(stage.locator("pre")).toContainText('[data-theme="dark"]');
  await expect(stage.locator("pre")).not.toContainText("--space-1");
  await stage.getByRole("tab", { name: "Figma" }).click();
  await expect(stage.getByRole("row", { name: /ink\/soft/ })).toHaveText("ink/soft#62625d#a8a8a1");
  await page.getByRole("tab", { name: "Motion" }).click();
  await expect(stage.getByRole("row", { name: /time\/quick/ })).toHaveText("time/quick120");
  await expect(stage).toContainText("--ease stays in the code");
  await stage.getByRole("link", { name: "See the motion tokens" }).click();
  await expect(page).toHaveURL(at("tokens/#motion"));
});

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768]]) test(`the way to a part's own page is in sight, ${width} × ${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.goto(at(""));
  await page.getByRole("tab", { name: "Accordion" }).click();
  const way = page.getByRole("link", { name: "See the accordion page" });
  await expect(way).toBeInViewport({ ratio: 1 });
  await expect(way).toHaveAttribute("data-kind", "secondary");
  const { x, y, width: w, height: h } = (await way.boundingBox())!, stage = (await page.locator(".stage").boundingBox())!, words = (await page.locator(".about p").boundingBox())!;
  expect(h).toBeGreaterThanOrEqual(32);
  expect(y, "under the stage").toBeGreaterThanOrEqual(stage.y + stage.height);
  expect(x + w, "at its right edge").toBeCloseTo(stage.x + stage.width, 0);
  expect(words.y >= y - 1 && words.y < y + h, "beside what the part is").toBe(true);
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("a"), [x + w / 2, y + h - 2]), "nothing lies over it").toBe(true);
  await page.getByRole("tab", { name: "Code" }).click();
  await page.locator(".code").getByRole("button", { name: "Copy" }).click();
  await way.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Accordion");
});

test("a list longer than the window shows where you are in it", async ({ page }) => {
  await page.goto(at("popover/"));
  await expect(page.locator(".index [aria-current]")).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("what stands side by side in an example doesn't touch", async ({ page }) => {
  for (const [slug, piece] of [["button", ".button"], ["toggle", ".button"], ["avatar", ".avatar"]]) {
    await page.goto(at(`${slug}/`));
    await wakeAll(page);
    const boxes = await page.locator(`.live ${piece}`).evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
    expect(boxes.length, slug).toBeGreaterThan(1);
    boxes.slice(1).forEach(([left], i) => expect(left - boxes[i][1], slug).toBeGreaterThanOrEqual(4));
  }
});

test.describe("when something doesn't come", () => {
  /** How the three browsers, and React, say that a file was lost. */
  const said = /ERR_FAILED|Load failed|loading failed|error loading|Importing a module|due to access control|preloaded using link preload|dynamically imported|JSHandle@object/i;
  /** Lets a file fail until it is allowed again. */
  const lose = async (page: Page, file: RegExp) => { let lost = true; await page.context().route(file, (route) => (lost ? route.abort() : route.fallback())); return () => { lost = false; }; };
  test("one example that is lost leaves the rest of the page, and is asked for again", async ({ page, complaints }) => {
    const again = await lose(page, /\/assets\/accordion-[^/]+\.js$/);
    await page.goto(at(""));
    await page.getByRole("tab", { name: "Accordion" }).click();
    await expect(page.locator(".stage")).toContainText("It didn’t load.");
    await page.getByRole("tab", { name: "Select", exact: true }).click();
    await expect(page.locator(".stage").getByRole("combobox")).toBeVisible();
    await page.getByRole("tab", { name: "Accordion" }).click();
    await expect(page.locator(".stage")).toContainText("It didn’t load.");
    again();
    await press(page, "Try again");
    await expect(page.getByRole("button", { name: "Can I send one again?" })).toBeVisible();
    expect(complaints.splice(0).filter((c) => !said.test(c))).toEqual([]);
  });
  test("a piece whose script is lost comes at the next press", async ({ page, complaints }) => {
    const again = await lose(page, /\/assets\/Make-[^/]+\.js$/);
    const failed = page.waitForEvent("requestfailed", (r) => r.url().includes("/Make-"));
    await page.goto(at(""));
    await failed;
    again();
    await press(page, "Ink");
    await expect.poll(() => token(page, "--radius-2")).toBe("0");
    expect(complaints.splice(0).filter((c) => !said.test(c))).toEqual([]);
  });
  test("an example on its way says so", async ({ page }) => {
    let go = () => {};
    const held = new Promise<void>((r) => { go = r; });
    await page.context().route(/\/assets\/menubar-[^/]+\.js$/, async (route) => { await held; await route.fallback(); });
    await page.goto(at(""));
    await page.getByRole("tab", { name: "Menubar" }).click();
    await expect(page.locator(".stage").getByRole("status")).toHaveText("On its way");
    go();
    await expect(page.locator(".stage").getByRole("menubar")).toBeVisible();
  });
  test("where nothing can be copied, it says so", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await page.goto(at("button/"));
    await press(page, "Copy tokens");
    await expect(page.getByText("Your browser didn’t let the page copy it")).toBeVisible();
  });
});

test("the page of the tokens tells the look that was kept", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nostos-look", '{"dark":true,"colour":"fig"}'));
  await page.goto(at("tokens/"));
  await wakeAll(page);
  await expect(page.locator('[data-value="accent"]')).toHaveText("#eaa3d6");
  await expect(page.locator('[data-value="paper"]')).toHaveText("#161615");
});

test("a look kept from an older version of the website is worked out once, not on every page", async ({ page }) => {
  await page.goto(at(""));
  await page.evaluate(() => { localStorage.setItem("nostos-look", '{"dark":true,"colour":"fig"}'); localStorage.setItem("nostos-worn", '{"v":"old","theme":"dark","css":""}'); });
  await page.goto(at("dialog/"));
  await wakeAll(page);
  await expect.poll(() => token(page, "--accent")).toBe("#eaa3d6");
  // On the next page it is there before any script.
  await page.context().route("**/assets/*.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto(at("select/"));
  expect([await token(page, "--accent"), await page.locator("html").getAttribute("data-theme")]).toEqual(["#eaa3d6", "dark"]);
});

test("an accent is the one you give, in the theme that is on", async ({ page }) => {
  await page.goto(at("button/"));
  await wakeAll(page);
  await press(page, "Dark");
  await press(page, /^Colours/);
  const code = page.getByRole("textbox", { name: "Accent, code" });
  await code.fill("#102030");
  await code.blur();
  await expect(code).toHaveValue("#102030");
  expect(await token(page, "--accent")).toBe("#102030");
  // How hard it is to read there is said, and read out with the field.
  await expect(code).toHaveAccessibleDescription(/^1\.\d low$/);
  await page.keyboard.press("Escape");
  await press(page, "Light");
  await expect.poll(() => token(page, "--accent")).toBe("#1c1c1a");
  // One given in light goes with it into the dark, as light as it must be to be read there.
  await press(page, /^Colours/);
  await code.fill("#102030");
  await page.keyboard.press("Escape");
  await press(page, "Dark");
  await expect.poll(() => token(page, "--accent")).not.toBe("#102030");
  // One of the five is itself in both.
  await page.getByRole("radio", { name: "Fig" }).click();
  await expect.poll(() => token(page, "--accent")).toBe("#eaa3d6");
});

test("what a press replaces can be brought back, and the keyboard keeps its place", async ({ page }) => {
  await page.goto(at("button/"));
  await wakeAll(page);
  await press(page, /^Shape/);
  await page.getByRole("dialog", { name: "Shape" }).getByRole("slider", { name: "Corners" }).press("End");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Reset" }).press("Enter");
  await expect(page.getByRole("button", { name: "Copy tokens" })).toBeFocused();
  await expect.poll(() => token(page, "--radius-2")).toBe(".5rem");
  await press(page, "Undo");
  await expect.poll(() => token(page, "--radius-2")).toBe("1rem");
  await press(page, "Ink");
  await press(page, "Undo");
  await expect.poll(() => token(page, "--radius-2")).toBe("1rem");
});

test("the bar holds all it has, whatever its letters", async ({ page }) => {
  await page.goto(at("button/"));
  await wakeAll(page);
  for (const type of ["inter", "mono", "Fira Code", "Bricolage Grotesque"]) for (const width of [1024, 1152, 1280, 1366, 1440, 1728]) {
    await page.setViewportSize({ width, height: 800 });
    // As another window would change it.
    await page.evaluate((t) => { localStorage.setItem("nostos-look", JSON.stringify({ colour: "aegean", corners: 3, type: t })); dispatchEvent(new StorageEvent("storage", { key: "nostos-look" })); }, type);
    await expect(page.getByRole("button", { name: "Reset" })).toBeVisible();
    await page.evaluate((t) => document.fonts.load(`550 13px "${t}"`), type);
    const wrong = await page.locator(".controls").evaluate((bar) => {
      const all = [...bar.querySelectorAll("button, [role=radio], input")].filter((e) => e.checkVisibility() && !e.closest(".font") && e.getBoundingClientRect().width > 2).concat([...bar.querySelectorAll(".font")]).map((e) => ({ name: e.textContent || e.getAttribute("aria-label"), r: e.getBoundingClientRect() })).sort((a, b) => a.r.left - b.r.left);
      return all.flatMap((e, i) => [...(e.r.right > innerWidth || e.r.left < 0 ? [`${e.name} leaves the window`] : []), ...(i && e.r.left < all[i - 1].r.right - 0.5 ? [`${e.name} lies on ${all[i - 1].name}`] : [])]);
    });
    expect(wrong, `${type} at ${width}`).toEqual([]);
  }
});

test("with everything at its largest, each page still fits, from the smallest phone up", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => localStorage.setItem("nostos-look", JSON.stringify({ unit: 6, text: 18, title: 32, control: 12, lines: 1.8, mark: 24, type: "mono" })));
  for (const path of ["", "tokens/", "number-field/", "toolbar/"]) {
    await page.goto(at(path));
    await wakeAll(page);
    expect(await token(page, "--space-1")).toBe("0.375rem");
    for (const width of [320, 640, 768, 1024]) {
      await page.setViewportSize({ width, height: 640 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} at ${width}`).toBe(0);
      const tops = await page.locator(".bar").evaluate((bar) => [...bar.querySelectorAll("a, button")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
      tops.slice(1).forEach(([left], i) => expect(left, `the top of ${path} at ${width}`).toBeGreaterThanOrEqual(tops[i][1]));
    }
    await page.setViewportSize({ width: 320, height: 640 });
  }
});

const clip = (page: Page) => { const film = page.locator(".film video"), is = <T>(read: (v: HTMLVideoElement) => T) => film.evaluate(read as never) as Promise<T>; return { film, is, now: () => is((v) => v.currentTime), paused: () => is((v) => v.paused) }; };
test("the film waits for a press, and is played, stopped, searched and made large by the bar under it", async ({ page, asked, browserName }) => {
  test.skip(browserName !== "chromium", "Whether the others have the film's format is up to the computer.");
  await page.goto(at(""));
  const { film, is, now, paused } = clip(page), line = page.getByRole("slider", { name: "Where the film is" });
  await film.scrollIntoViewIfNeeded();
  await wakeAll(page);
  await page.waitForTimeout(500);
  expect(asked.filter((a) => a.endsWith(".mp4"))).toEqual([]);
  await press(page, /^Watch the whole circle/);
  await expect.poll(now).toBeGreaterThan(0.2);
  // The browser's own controls would lie over the words in the picture.
  await expect(film).not.toHaveAttribute("controls");
  // The button that was pressed has gone: the keys go to the one that stops it.
  await expect(page.getByRole("button", { name: "Pause the film" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect.poll(paused).toBe(true);
  await expect(page.getByRole("button", { name: "Play the film" })).toBeFocused();
  const from = await now();
  await line.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(now).toBeCloseTo(from + 5, 0);
  await expect(line).toHaveAttribute("aria-valuetext", /^0:05 of 2:38$/);
  const box = (await line.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(now).toBeCloseTo(79.4, 0);
  await expect(line).toHaveAttribute("aria-valuetext", /^1:19 of 2:38, step 4, Change something in Figma$/);
  expect(await paused()).toBe(true);
  // The picture itself is the largest button.
  await film.click();
  await expect.poll(paused).toBe(false);
  await press(page, "Fill the screen");
  await expect(page.getByRole("button", { name: "Leave the full screen" })).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement?.contains(document.querySelector(".film input")))).toBe(true);
  await press(page, "Leave the full screen");
  await expect(page.getByRole("button", { name: "Fill the screen" })).toBeVisible();
  // At its end it can be played again.
  await is((v) => { v.currentTime = v.duration - 0.2; });
  await expect(page.getByRole("button", { name: "Play the film again" })).toBeVisible();
  await press(page, "Play the film again");
  await expect.poll(now).toBeLessThan(5);
});
test("each step takes the film to its place", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Whether the others have the film's format is up to the computer.");
  await page.goto(at(""));
  await wakeAll(page);
  const { film, is, now, paused } = clip(page), starts = await page.locator(".steps > li").evaluateAll((all) => all.map((li) => Number((li.querySelector("[data-at]") as HTMLElement).dataset.at)));
  expect(starts).toHaveLength(7);
  expect(starts).toEqual([...starts].sort((a, b) => a - b));
  // The line has a gap where each step begins.
  const gaps = await page.locator(".player-line").evaluate((line) => { const all = line.getBoundingClientRect(); return [...line.querySelectorAll("i")].map((i) => { const gap = i.getBoundingClientRect(); return (gap.x + gap.width / 2 - all.x - 7) / (all.width - 14); }); });
  expect(gaps.map((share) => Math.round(share * 158.9))).toEqual(starts.map(Math.round));
  await press(page, /^Watch 1:19 ?, step 4, Change something in Figma$/);
  await expect.poll(now).toBeGreaterThan(starts[3]);
  expect(await now()).toBeLessThan(starts[3] + 3);
  expect(await is((v) => v.duration)).toBeGreaterThan(starts[6] + 10);
  await expect(film).toBeInViewport({ ratio: 0.99 });
  expect(await paused()).toBe(false);
});
test("a step pressed first of all begins the film at that step", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Whether the others have the film's format is up to the computer.");
  await page.goto(at(""));
  await press(page, /^Watch 2:12 ?, step 7, And the other way round$/);
  const { film, now } = clip(page);
  await expect.poll(now).toBeGreaterThan(131);
  await expect(film).toBeInViewport({ ratio: 0.99 });
});
test("the whole film and its bar stand above the one with the tokens, whatever the window's size", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1440, 640], [1024, 768], [390, 844], [320, 640], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.goto(at(""));
    await wakeAll(page);
    const player = page.locator(".player");
    await player.evaluate((f) => f.scrollIntoView({ block: "nearest", behavior: "instant" }));
    // On a small window the bar is a button in a corner.
    const all = (await player.boundingBox())!, film = (await page.locator(".screen").boundingBox())!, end = (await page.locator(".controls").boundingBox())?.y ?? height;
    expect(all.y, `${width} by ${height}`).toBeGreaterThanOrEqual(0);
    expect(all.y + all.height, `${width} by ${height}`).toBeLessThanOrEqual(end);
    expect(film.width / film.height, `${width} by ${height}`).toBeCloseTo(width < 640 ? 4 / 5 : 16 / 9, 1);
  }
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
