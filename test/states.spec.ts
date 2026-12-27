// What is disabled looks it and stays as it is under the pointer, and nothing moves for who asks for less motion.
import { expect, test } from "@playwright/test";
import { show, stories } from "./starter.ts";

const disabled = stories.filter((id) => id.endsWith("disabled"));

test("each part that can be disabled has an example of it", () => {
  expect([...new Set(disabled.map((id) => id.split("--")[0]))].sort()).toEqual([
    "atoms-button", "atoms-checkbox", "atoms-icon-button", "atoms-input", "atoms-radio", "atoms-switch", "atoms-toggle",
    "molecules-autocomplete", "molecules-combobox", "molecules-field", "molecules-listbox", "molecules-number-field", "molecules-otp-field", "molecules-password-field", "molecules-select", "molecules-slider", "molecules-toggle-group",
    "organisms-accordion", "organisms-collapsible",
  ]);
});

for (const id of disabled) {
  test(`${id} doesn't answer the pointer`, async ({ page }) => {
    await show(page, id);
    const control = page.locator("#storybook-root :is(button, input:not([aria-hidden]), [role=checkbox], [role=radio], [role=switch], [role=combobox], [role=option])").first();
    const looks = () => control.evaluate((el) => {
      const { backgroundColor, borderColor, color } = getComputedStyle(el);
      const { x, y, width, height } = el.getBoundingClientRect();
      return { backgroundColor, borderColor, color, hand: getComputedStyle(document.elementFromPoint(x + width / 2, y + height / 2)!).cursor === "pointer" };
    });
    const before = await looks();
    expect(before.hand).toBe(false);
    await control.hover({ force: true });
    expect(await looks()).toEqual(before);
  });
}

/** What opens over the page, by its parts: each has an example that is open. */
const OVER = ["alert-dialog", "dialog", "drawer", "popover", "preview-card", "toast", "tooltip"];
const partOf = (id: string) => id.split("--")[0].replace(/^\w+-/, "");
const opened = stories.filter((id) => OVER.includes(partOf(id)) && !id.endsWith("closed"));

test("each part that opens over the page has an example of it open", () => {
  expect([...new Set(opened.map(partOf))].sort()).toEqual(OVER);
});

for (const id of opened) {
  test(`${id} looks as a pointer opens it: the ring is for the keyboard`, async ({ page }) => {
    await show(page, id);
    await page.waitForTimeout(300);
    await expect(page.locator(":focus-visible")).toHaveCount(0);
  });
}

test("nothing moves for who asks for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const moving: string[] = [];
  for (const id of stories) {
    await show(page, id);
    moving.push(...(await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => {
      const { transitionDuration, animationName } = getComputedStyle(el);
      return animationName !== "none" || transitionDuration.split(", ").some((d) => parseFloat(d) > 0.001);
    }).map((el) => String(el.className)))).map((c) => `${id}: ${c}`));
  }
  expect(moving).toEqual([]);
});
