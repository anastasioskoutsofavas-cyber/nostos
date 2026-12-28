// The plugin's window, in a browser: what it asks of the plugin, and what it shows of the answers.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BASE, ORIGIN, STARTER } from "../../website/address.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const KIT = here("./example");
const kit = JSON.parse(readFileSync(`${KIT}/kit.json`, "utf8"));
// The window is set in the computer's own letters. Here it gets the same ones everywhere, so that a width is a width.
const INTER = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${readFileSync(here("../../starter/src/inter.woff2")).toString("base64")});font-weight:100 900}`;
const answer = (page: Page, message: object) => page.evaluate((m) => window.postMessage({ pluginMessage: m }, "*"), message);
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: { ask: string; at?: number }[] }).asked.map(({ ask, at }) => (at === undefined ? ask : `${ask} ${at}`)));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 640 });
  await page.addInitScript(() => {
    const seen: unknown[] = ((window as unknown as { asked: unknown[] }).asked = []);
    window.addEventListener("message", (e) => e.data.pluginMessage?.ask && seen.push(e.data.pluginMessage));
  });
  await page.goto(`file://${here("../ui.html")}`);
  await page.addStyleTag({ content: INTER });
  await page.evaluate(() => document.fonts.load("600 12px Inter"));
  await page.getByLabel("Choose the kit's folder").setInputFiles(KIT);
  await expect.poll(() => asked(page)).toEqual(["plan"]);
});

test("a folder is asked for, and one without a kit is said to have none", async ({ page }) => {
  expect(await page.getByLabel("Choose the kit's folder").getAttribute("webkitdirectory")).not.toBeNull();
  await page.getByLabel("Choose the kit's folder").setInputFiles(here("../src"));
  await expect(page.getByRole("status")).toContainText("kit.json");
  await expect(page.getByRole("button", { name: "Draw" })).toBeDisabled();
});

test("someone without a kit is told where to get one, until they have chosen theirs", async ({ page }) => {
  const help = page.getByRole("region", { name: "No kit yet?" });
  // The window as it opens: no kit is chosen yet.
  await page.reload();
  await expect(help).toBeVisible();
  // A window in Figma can't go to a page itself: each opens in the browser. They are the addresses the website has.
  for (const [name, to] of [["Download the starter", STARTER], ["How it works", `${ORIGIN}${BASE}`]]) {
    await expect(help.getByRole("link", { name })).toHaveAttribute("href", to);
    await expect(help.getByRole("link", { name })).toHaveAttribute("target", "_blank");
  }
  expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight])).toEqual([true, true]);
  // The wrong folder is no reason to take the help away.
  await page.getByLabel("Choose the kit's folder").setInputFiles(here("../src"));
  await expect(page.getByRole("status")).toContainText("There is no kit.json");
  await expect(help).toBeVisible();
  await page.getByLabel("Choose the kit's folder").setInputFiles(KIT);
  await expect(help).toBeHidden();
});

test("the plan is read before Draw can be pressed, and what is gone gives nothing to draw", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [{ what: "by hand", says: "color/ink was changed by hand from #000000 to #ff0000" }, { what: "make", says: "Chip" }] });
  await expect(page.getByRole("listitem")).toHaveText([/by hand.*Drawing writes the code's value over it/, "Make: Chip"]);
  await page.getByRole("button", { name: "Draw" }).click();
  await expect.poll(() => asked(page)).toEqual(["plan", "draw"]);
  // What is gone from the code, and what someone changed, stay as they are.
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [{ what: "gone", says: "Link is no longer in the code" }, { what: "yours", says: "Chip: gap was changed by hand from 4 to 6" }] });
  await expect(page.getByRole("button", { name: "Draw" })).toBeDisabled();
  await expect(page.getByRole("listitem")).toHaveText(["Link is no longer in the code", "Chip: gap was changed by hand from 4 to 6. It stays as it is."]);
  await expect(page.getByRole("status")).toHaveText("small 1.0.0 is drawn already. What you changed stays, and some is no longer in the code:");
});

test("a file that changed since the plan was read: the plan is shown again, and nothing is drawn until the next yes", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [{ what: "change", says: "Chip: gap goes from 4 to 8" }] });
  await page.getByRole("button", { name: "Draw" }).click();
  await expect(page.getByRole("button", { name: "Draw" })).toBeDisabled();
  await answer(page, { say: "plan", project: "small 1.0.0", again: true, drawn: true, changes: [{ what: "by hand", says: "Chip: fill was changed by hand" }, { what: "change", says: "Chip: gap goes from 4 to 8" }] });
  await expect(page.getByRole("status")).toContainText("changed since you read this, so nothing is drawn yet");
  await expect(page.getByRole("listitem")).toHaveText([/Chip: fill was changed by hand/, "Chip: gap goes from 4 to 8"]);
  await page.getByRole("button", { name: "Draw" }).click();
  await expect.poll(() => asked(page)).toEqual(["plan", "draw", "draw"]);
});

test("Check and Compare wait until something is drawn", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: false, changes: [{ what: "make", says: "Chip" }] });
  for (const name of ["Check", "Compare"]) await expect(page.getByRole("button", { name })).toBeDisabled();
  await answer(page, { say: "drawn", changes: 1, parts: 1 });
  for (const name of ["Check", "Compare"]) await expect(page.getByRole("button", { name })).toBeEnabled();
});

test("Check: what isn't explained comes first, then each plain value with its reason", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await page.getByRole("button", { name: "Check" }).click();
  await answer(page, {
    say: "checked",
    tied: 900,
    unexplained: [{ layer: "Chip", field: "left padding", value: "13", reason: "the code has space/3" }],
    plain: [{ layer: "Chip", field: "line's width", value: "1.5", reason: "border: 1.5px solid" }],
  });
  await expect(page.getByRole("status")).toContainText("900 values are tied");
  await expect(page.getByRole("listitem")).toHaveText(["Chip: left padding is 13, but the code has space/3", "Chip: line's width is 1.5. In code: border: 1.5px solid"]);
});

test("the buttons stay where they are when a message takes two lines", async ({ page }) => {
  await answer(page, { say: "drawn", changes: 1, parts: 1 });
  const at = async () => (await page.getByRole("button", { name: "Compare" }).boundingBox())!.y;
  const before = await at();
  await answer(page, { say: "checked", tied: 1206, unexplained: [], plain: Array(79).fill({ layer: "Chip", field: "gap", value: "1", reason: "gap: 1px" }) });
  await expect(page.getByRole("status")).toContainText("1206");
  expect(await at()).toBe(before);
});

test("Compare: what differs in size comes first, the most before the rest, then the others as the kit has them", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await page.getByRole("button", { name: "Compare" }).click();
  const one = (part: string, wider = 0, higher = 0) => ({ part, look: "Theme=Light", picture: "none.png", code: { width: 40, height: 20 }, figma: { width: 40 + wider, height: 20 + higher }, ok: !wider && !higher });
  await answer(page, { say: "compared", looks: [one("Chip"), one("Link"), one("Nav", 1.72), one("Row"), one("Tab", -1, -4.5)] });
  await expect(page.getByRole("status")).toHaveText("2 of 5 differ from the code in size, by up to 4.5 pixels. They come first.");
  for (const part of ["Tab", "Nav", "Chip", "Link", "Row"]) {
    await expect(page.locator("#look")).toHaveText(`${part}: Theme=Light`);
    await page.keyboard.press("ArrowRight");
  }
  // Each picture is asked for by the look's place in the kit.
  await expect.poll(() => asked(page)).toEqual(["plan", "compare", "look 4", "look 2", "look 0", "look 1", "look 3"]);
  const png = [...readFileSync(`${KIT}/${kit.components[0].variants[0].picture}`)];
  await page.evaluate((bytes) => window.postMessage({ pluginMessage: { say: "look", at: 3, png: new Uint8Array(bytes), x: 0, y: 0, width: 40, height: 20, paper: "#ffffff" } }, "*"), png);
  await expect(page.getByRole("img", { name: "Row, Theme=Light, in Figma" })).toBeVisible();
});

test("Compare: the code's picture beside Figma's at the same size, one look at a time, from the keyboard too", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await page.getByRole("button", { name: "Compare" }).click();
  const looks = kit.components.flatMap((c: { name: string; variants: { picture: string; size: object }[] }) => c.variants.map((v) => ({ part: c.name, look: v.picture, picture: v.picture, code: v.size, figma: v.size, ok: true })));
  looks[1] = { ...looks[1], figma: null, ok: false };
  await answer(page, { say: "compared", looks });
  await expect(page.getByRole("status")).toHaveText("1 of 36 isn't there. It comes first.");
  await expect(page.locator("#sizes")).toContainText("not there");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("2 of 36", { exact: true })).toBeVisible();
  await expect.poll(() => asked(page)).toContain("look 0");
  // Figma's own picture of it, as big as the part.
  const png = readFileSync(`${KIT}/${looks[0].picture}`);
  await page.evaluate(([bytes, m]) => window.postMessage({ pluginMessage: { ...(m as object), png: new Uint8Array(bytes as number[]) } }, "*"), [[...png], { say: "look", at: 0, x: 0, y: 0, width: 100, height: 22, paper: "#ffffff" }] as const);
  const code = page.getByRole("img", { name: /in the code/ });
  const figma = page.getByRole("img", { name: /in Figma/ });
  await expect(code).toBeVisible();
  await expect(figma).toBeVisible();
  const box = async (name: string) => (await page.locator(`#${name}`).boundingBox())!;
  const [a, b] = [await box("code"), await box("figma")];
  expect([b.width, b.height]).toEqual([a.width, a.height]);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("3 of 36", { exact: true })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("1 of 36", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Back" })).toBeDisabled();
  // Nav, the widest, still fits the window.
  for (let i = 0; i < 35; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("36 of 36", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

const YOURS = {
  say: "yours",
  lines: ["color/brand in light goes from #0f766e to #b45309", "space/4 goes from 16 to 20"],
  stays: ["Button: description was changed by hand"],
  text: 'Changes made in Figma to small.\n\n- "one"\n\n{"format":1}\n',
  file: '{\n "format": 1\n}',
  name: "small-changes.json",
};
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("Your changes: what can go to the code, then what only Figma has, copied and saved as the plugin gives it", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await expect(button(page, "Copy")).toBeHidden();
  await button(page, "Your changes").click();
  await expect.poll(() => asked(page)).toEqual(["plan", "yours"]);
  await answer(page, YOURS);
  await expect(page.getByRole("status")).toContainText("2 changes can go to the code. Copy them");
  await expect(page.getByRole("listitem")).toHaveText([...YOURS.lines, "Only Figma has these:", ...YOURS.stays]);
  await page.evaluate(() =>
    document.addEventListener("copy", () => {
      const field = document.activeElement as HTMLTextAreaElement;
      (window as unknown as { copied: string }).copied = field.value.slice(field.selectionStart, field.selectionEnd);
    }),
  );
  await button(page, "Copy").focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(YOURS.text);
  await expect(page.getByRole("status")).toContainText("Copied");
  // Where they were, so that the next key goes on from there.
  await expect(button(page, "Copy")).toBeFocused();
  const [saved] = await Promise.all([page.waitForEvent("download"), button(page, "Save as a file").click()]);
  expect(saved.suggestedFilename()).toBe("small-changes.json");
  expect(readFileSync((await saved.path())!, "utf8")).toBe(YOURS.file);
  await expect(page.getByRole("status")).toContainText("small-changes.json");
});

test("a file with nothing changed has nothing to hand over, and what only Figma has can still be put back", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await button(page, "Your changes").click();
  await answer(page, { ...YOURS, lines: [], stays: [] });
  await expect(page.getByRole("status")).toHaveText("You changed nothing in this file since it was drawn.");
  for (const name of ["Copy", "Save as a file", "Put the code's values back"]) await expect(button(page, name)).toBeDisabled();
  await button(page, "Your changes").click();
  await answer(page, { ...YOURS, lines: [] });
  await expect(page.getByRole("status")).toContainText("only Figma has");
  for (const name of ["Copy", "Save as a file"]) await expect(button(page, name)).toBeDisabled();
  // There is nothing to copy first, so nothing is said of that.
  await button(page, "Put the code's values back").click();
  await answer(page, { say: "back", changes: [{ what: "by hand", says: "Button: opacity was changed by hand from 1 to 0.5" }] });
  await expect(page.getByRole("status")).toHaveText("This writes the code's values over what you changed.");
  await button(page, "No, keep mine").click();
  // One change is said as one.
  await button(page, "Your changes").click();
  await answer(page, { ...YOURS, lines: YOURS.lines.slice(0, 1) });
  await expect(page.getByRole("status")).toContainText("One change can go to the code. Copy it");
});

test("the code's values go back only after what goes was read, and No goes back to the list", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await button(page, "Your changes").click();
  await answer(page, YOURS);
  await button(page, "Put the code's values back").click();
  await expect.poll(() => asked(page)).toEqual(["plan", "yours", "back"]);
  const goes = { say: "back", changes: [{ what: "by hand", says: "color/brand in Colour light was changed by hand from #0f766e to #b45309" }, { what: "make", says: "Chip" }] };
  await answer(page, goes);
  await expect(page.getByRole("status")).toHaveText("This writes the code's values over what you changed. Copy your changes first if the code should have them.");
  await expect(page.getByRole("listitem")).toHaveText([goes.changes[0].says, "Make: Chip"]);
  await expect(button(page, "Copy")).toBeHidden();
  // The one that changes nothing is where the next key goes.
  await expect(button(page, "No, keep mine")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listitem").first()).toHaveText(YOURS.lines[0]);
  await expect(button(page, "Yes, put them back")).toBeHidden();
  await button(page, "Put the code's values back").click();
  await answer(page, { ...goes, again: true });
  await expect(page.getByRole("status")).toContainText("changed since you read this");
  await button(page, "Yes, put them back").click();
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { asked: object[] }).asked)).at(-1)).toEqual({ ask: "draw", back: true });
  await answer(page, { say: "drawn", changes: 2, parts: 1, back: true });
  await expect(page.getByRole("status")).toHaveText("Done: the code's values are back. Undo in Figma brings yours back.");
  for (const name of ["Yes, put them back", "No, keep mine", "Copy"]) await expect(button(page, name)).toBeHidden();
});

test("while the plugin works nothing else can be pressed, and what it can't do is said", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [{ what: "make", says: "Chip" }] });
  await button(page, "Your changes").click();
  for (const name of ["Draw", "Check", "Compare", "Your changes"]) await expect(button(page, name)).toBeDisabled();
  await answer(page, { say: "stopped", text: "Figma can't find the page." });
  await expect(page.getByRole("status")).toHaveText("Figma can't find the page.");
  await expect(button(page, "Copy")).toBeHidden();
});

test("all buttons are on one line, and a long list scrolls under them", async ({ page }) => {
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await button(page, "Your changes").click();
  await answer(page, { ...YOURS, lines: Array.from({ length: 80 }, (_, i) => `space/${i} goes from ${"8".repeat(120)} to 10`) });
  const top = async (name: string) => (await button(page, name).boundingBox())!.y;
  const [first, second] = [["Draw", "Check", "Compare", "Your changes"], ["Copy", "Save as a file", "Put the code's values back"]];
  for (const row of [first, second]) for (const name of row) expect(await top(name)).toBe(await top(row[0]));
  expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight])).toEqual([true, true]);
  const list = page.getByRole("list");
  expect(await list.evaluate((n) => n.scrollHeight > n.clientHeight && n.clientHeight > 300)).toBe(true);
});

test("where a computer's letters are wide, a button goes to the next line in one piece, and none leaves the window", async ({ page }) => {
  const height = async (name: string) => (await button(page, name).boundingBox())!.height;
  const one = await height("Draw");
  await page.addStyleTag({ content: "*{letter-spacing:0.15em}" });
  await answer(page, { say: "plan", project: "small 1.0.0", drawn: true, changes: [] });
  await button(page, "Your changes").click();
  await answer(page, { ...YOURS });
  for (const name of ["Draw", "Check", "Compare", "Your changes", "Copy", "Save as a file", "Put the code's values back"]) {
    expect(await height(name), name).toBe(one);
    const { x, width } = (await button(page, name).boundingBox())!;
    expect(x + width, name).toBeLessThanOrEqual(560 - 16);
  }
  expect((await page.locator(".choose").boundingBox())!.height).toBe(one);
});
