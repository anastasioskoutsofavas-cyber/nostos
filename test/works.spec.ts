// Each part does what it is for, by keyboard or by pointer. Base UI tests its own behaviour; this finds a part of the
// starter that gets in its way.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { show } from "./starter.ts";

test("a form says at each field what is missing, and goes to the first", async ({ page }) => {
  await show(page, "organisms-form--rest");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".field-error")).toHaveCount(2);
  for (const said of await page.locator(".field-error").all()) await expect(said).not.toBeEmpty();
  await expect(page.locator(".field-help:visible")).toHaveCount(0);
  await expect(page.getByLabel("Name")).toBeFocused();
});

test("a form shows what the server found at its field", async ({ page }) => {
  await show(page, "organisms-form--refused");
  await expect(page.getByText("This address is in use already.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAccessibleDescription(/in use already/);
  await expect(page.getByText("As it should appear on the invoice.")).toBeVisible();
});

test("a password shows when asked", async ({ page }) => {
  await show(page, "molecules-password-field--hidden");
  const line = page.getByLabel("Password", { exact: true });
  await expect(line).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(line).toHaveAttribute("type", "text");
});

test("a number goes up and down by its buttons, and stops at its least", async ({ page }) => {
  await show(page, "molecules-number-field--rest");
  const line = page.getByLabel("Guests");
  await page.getByRole("button", { name: "Increase" }).click();
  await expect(line).toHaveValue("3");
  const less = page.getByRole("button", { name: "Decrease" });
  await less.click();
  await less.click();
  await expect(line).toHaveValue("1");
  await expect(less).toBeDisabled();
});

test("a code goes from box to box as it is typed", async ({ page }) => {
  await show(page, "molecules-otp-field--empty");
  await page.getByRole("textbox", { name: "Code" }).click();
  await page.keyboard.type("420917");
  const boxes = page.locator(".otp-field > .input");
  expect(await boxes.evaluateAll((all) => all.map((b) => (b as HTMLInputElement).value).join(""))).toBe("420917");
  await expect(page.getByLabel("Digit 6 of 6")).toBeFocused();
});

test("one checkbox ticks all of its group", async ({ page }) => {
  await show(page, "atoms-checkbox--group-with-all");
  const all = page.getByRole("checkbox", { name: "Everything" });
  await expect(all).toHaveAttribute("aria-checked", "mixed");
  await all.click();
  for (const box of await page.getByRole("checkbox").all()) await expect(box).toBeChecked();
});

test("a slider goes by the arrow keys, and says its number", async ({ page }) => {
  await show(page, "molecules-slider--one");
  await page.getByRole("slider", { name: "Volume" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".amount-value")).toHaveText("41");
  await show(page, "molecules-slider--two");
  await expect(page.getByLabel("Price, from")).toHaveValue("20");
  await expect(page.getByLabel("Price, to")).toHaveValue("70");
});

test("a select is opened and chosen from by keyboard, but not what is disabled", async ({ page }) => {
  await show(page, "molecules-select--chosen");
  await page.getByRole("combobox", { name: "Country" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Portugal" })).toBeFocused();
  await expect(page.getByRole("option", { name: "Norway" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Country" })).toHaveText("Iceland");
});

test("a value too long for its select ends in dots, and pushes nothing out", async ({ page }) => {
  await show(page, "molecules-select--chosen");
  const box = page.getByRole("combobox", { name: "Country" });
  const was = await box.boundingBox();
  await box.locator(".select-value").evaluate((v) => void (v.textContent = "South Georgia and the South Sandwich Islands"));
  expect(await box.boundingBox()).toEqual(was);
  expect(await box.locator(".select-value").evaluate((v) => [v.getClientRects().length, v.scrollWidth > v.clientWidth, v.clientHeight < 24])).toEqual([1, true, true]);
  const [end, arrow] = await Promise.all([box, box.locator(".input-arrow")].map(async (at) => (await at.boundingBox())!));
  expect(arrow.x + arrow.width).toBeLessThan(end.x + end.width);
});

test("a combobox finds by typing, and takes what is chosen", async ({ page }) => {
  await show(page, "molecules-combobox--rest");
  const line = page.getByRole("combobox", { name: "City" });
  await line.click();
  await page.keyboard.type("lj");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(line).toHaveValue("Ljubljana");
});

test("an autocomplete offers what goes with the letters, and leaves any other word as it is", async ({ page }) => {
  await show(page, "molecules-autocomplete--rest");
  const line = page.getByRole("combobox", { name: "Search" });
  await line.click();
  await page.keyboard.type("tide");
  await expect(page.getByRole("option")).toHaveCount(2);
  await page.getByRole("option", { name: "tide table" }).click();
  await expect(line).toHaveValue("tide table");
  await line.fill("lighthouse");
  await page.keyboard.press("Tab");
  await expect(line).toHaveValue("lighthouse");
});

test("a listbox is chosen from by keyboard, and shows where the keyboard is", async ({ page }) => {
  await show(page, "molecules-listbox--rest");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  const slack = page.getByRole("option", { name: "Slack water" });
  await expect(page.getByRole("listbox", { name: "When to sail" })).toBeVisible();
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".listbox, .listbox *")].filter((el) => parseFloat(getComputedStyle(el).outlineWidth) >= 2 && getComputedStyle(el).outlineStyle === "solid").map((el) => el.textContent))).toEqual(["Slack water"]);
  await page.keyboard.press("Enter");
  await expect(slack).toHaveAttribute("aria-selected", "true");
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a dialog closes by Escape or a click beside it, and gives the focus back to its button", async ({ page }) => {
  await show(page, "organisms-dialog--open");
  const dialog = page.getByRole("dialog", { name: "Share this folder" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await button(page, "Share").click();
  await expect(page.getByLabel("Email")).toBeFocused();
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);
  await expect(button(page, "Share")).toBeFocused();
});

test("an alert dialog waits for one of its buttons", async ({ page }) => {
  await show(page, "organisms-alert-dialog--open");
  const asks = page.getByRole("alertdialog", { name: "Delete this invoice?" });
  await page.mouse.click(5, 5);
  await expect(asks).toBeVisible();
  await expect(asks).toHaveAccessibleDescription(/can’t be brought back/);
  await button(page, "Keep it").click();
  await expect(asks).toHaveCount(0);
});

test("a drawer closes by its cross, and by a swipe to its side", async ({ page }) => {
  await show(page, "organisms-drawer--open");
  const drawer = page.getByRole("dialog", { name: "Filters" });
  await button(page, "Close").click();
  await expect(drawer).toHaveCount(0);
  await button(page, "Filters").click();
  await expect(drawer).toBeVisible();
  await page.waitForTimeout(400);
  const { x, y, height } = (await drawer.boundingBox())!;
  await page.mouse.move(x + 20, y + height - 60);
  await page.mouse.down();
  await page.mouse.move(x + 260, y + height - 60, { steps: 12 });
  await page.mouse.up();
  await expect(drawer).toHaveCount(0);
});

test("a popover opens beside its button, and Escape closes it", async ({ page }) => {
  await show(page, "organisms-popover--open");
  const popover = page.getByRole("dialog", { name: "Size of the picture" });
  await expect(popover).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toHaveCount(0);
  await button(page, "Size").click();
  await expect(popover.getByRole("textbox").first()).toBeFocused();
});

test("what opens beside something opens at the side it is told to, and a tooltip's arrow points there", async ({ page }) => {
  const boxOf = (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().toJSON() as { left: number; right: number; top: number; bottom: number });
  type Box = Awaited<ReturnType<typeof boxOf>>;
  /** At which side of another box it lies. */
  const sideOf = (it: Box, of: Box) => (it.bottom <= of.top + 0.5 ? "top" : it.left >= of.right - 0.5 ? "right" : it.top >= of.bottom - 0.5 ? "bottom" : it.right <= of.left + 0.5 ? "left" : "over it");

  await show(page, "atoms-tooltip--sides");
  for (const [side, back, name] of [["top", "bottom", "Top"], ["right", "left", "Right"], ["bottom", "top", "Bottom"], ["left", "right", "Left"]] as const) {
    await page.keyboard.press("Tab");
    const tooltip = page.locator(".tooltip", { hasText: side });
    await expect(tooltip).toBeVisible();
    const [its, opener, arrow] = await Promise.all([boxOf(tooltip), boxOf(button(page, name)), boxOf(tooltip.locator(".tooltip-arrow path"))]);
    expect([side, sideOf(its, opener), sideOf(arrow, its), sideOf(opener, arrow)]).toEqual([side, side, back, back]);
    const gap = { top: arrow.top - its.bottom, right: its.left - arrow.right, bottom: its.top - arrow.bottom, left: arrow.left - its.right }[side];
    expect(Math.abs(gap)).toBeLessThan(0.5);
    const across = side === "top" || side === "bottom";
    const middle = (b: Box) => (across ? b.left + b.right : b.top + b.bottom) / 2;
    expect(Math.abs(middle(arrow) - middle(opener))).toBeLessThan(1);
  }

  for (const [story, opened, opener, side, edge] of [
    ["organisms-popover--beside", ".popover", "button", "right", "top"],
    ["molecules-preview-card--above", ".popover", "a", "top", "left"],
    ["molecules-menu--above", ".menu", "button", "top", "right"],
  ] as const) {
    await show(page, story);
    await page.waitForTimeout(300);
    const [its, by] = [await boxOf(page.locator(opened)), await boxOf(page.locator(`#storybook-root ${opener}`))];
    expect([story, sideOf(its, by), Math.abs(its[edge] - by[edge]) < 1]).toEqual([story, side, true]);
  }
});

test("every word a part says by itself can be in another language", async ({ page }) => {
  await show(page, "start--in-another-language");
  /** What is there to read or to hear, and isn't Greek. */
  const others = () => page.evaluate(() => {
    const heard = ["aria-label", "aria-roledescription", "aria-valuetext", "aria-description", "placeholder", "title", "alt"];
    return [...document.querySelectorAll("body *")]
      .filter((el) => !el.closest("script, style, .sb-wrapper, #storybook-docs"))
      .flatMap((el) => [...[...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent), ...heard.map((name) => el.getAttribute(name))])
      // The one that Base UI keeps to itself: its own button that closes an open list, for a screen reader.
      .filter((words) => /[a-z]/i.test(words ?? "") && words !== "Dismiss");
  });
  expect(await others()).toEqual([]);
  await button(page, "Εμφάνιση κωδικού").click();
  await button(page, "Εμφάνιση όλων").click();
  await expect(page.getByRole("option", { name: "Ραφήνα" })).toBeVisible();
  expect(await others()).toEqual([]);
  await page.getByLabel("Λιμάνι", { exact: true }).fill("ω");
  await expect(page.getByText("Κανένα λιμάνι με αυτό το όνομα")).toBeVisible();
  expect(await others()).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByLabel("Πλοίο").fill("ω");
  await expect(page.getByText("Κανένα πλοίο με αυτό το όνομα")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Κράτηση").click();
  await button(page, "Φίλτρα").click();
  await expect(page.getByRole("dialog", { name: "Φίλτρα" })).toBeVisible();
  await expect(page.getByText("Η κράτηση έγινε")).toBeVisible();
  expect(await others()).toEqual([]);
});

test("a preview card shows for the pointer and for the keyboard, and its link stays a link", async ({ page }) => {
  await show(page, "molecules-preview-card--closed");
  const card = page.getByText("High and low water");
  await expect(card).toHaveCount(0);
  const link = page.getByRole("link", { name: "tide tables" });
  await link.hover();
  await expect(card).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(card).toHaveCount(0);
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(card).toBeVisible();
  await expect(link).toHaveAttribute("href", "#tide-tables");
});

test("a toast is shown from anywhere, does what its button says, and goes by its cross", async ({ page }) => {
  await show(page, "molecules-toast--plain");
  const toasts = page.locator(".toast");
  await expect(toasts).toHaveCount(1);
  await button(page, "Say it again").click();
  await expect(toasts).toHaveCount(2);
  await toasts.first().hover();
  await toasts.first().getByRole("button", { name: "Try now" }).click();
  await expect(page.getByText("Sending them now")).toBeVisible();
  // One that still slides in goes from under the pointer, and then they fold together, as they should.
  const atRest = () =>
    page.waitForFunction(() => !document.querySelector(".toast:is([data-starting-style], [data-ending-style])") && document.getAnimations().every((a) => a.playState !== "running"));
  while (await toasts.count()) {
    const left = await toasts.count();
    await atRest();
    await toasts.first().hover();
    await toasts.first().getByRole("button", { name: "Close" }).click();
    await expect(toasts).toHaveCount(left - 1);
  }
});

test("a toast that says what went wrong is read out at once, and can be reached by keyboard", async ({ page }) => {
  await show(page, "molecules-toast--error");
  await expect(page.getByRole("alert")).toContainText("Two invoices wait to be sent");
  await page.keyboard.press("F6");
  await page.keyboard.press("Tab");
  const toast = page.getByRole("alertdialog", { name: "Two invoices wait to be sent" });
  await expect(toast).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(toast.getByRole("button", { name: "Try now" })).toBeFocused();
});

test("an icon button says what it does to who can't see its icon", async ({ page }) => {
  await show(page, "atoms-icon-button--rest");
  await expect(button(page, "Close")).toBeVisible();
});

test("a context menu opens where the pointer is, and does what is chosen", async ({ page }) => {
  await show(page, "molecules-context-menu--closed");
  const place = page.getByText("Right-click this note");
  const { x, y } = (await place.boundingBox())!;
  await page.mouse.click(x + 30, y + 10, { button: "right" });
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await page.waitForTimeout(300);
  const at = (await menu.boundingBox())!;
  expect([Math.abs(at.x - x - 30) < 8, Math.abs(at.y - y - 10) < 8]).toEqual([true, true]);
  await page.getByRole("menuitem", { name: "Copy" }).click();
  await expect(menu).toHaveCount(0);
});

test("a menubar goes from menu to menu by the arrow keys, and Escape gives the focus back", async ({ page }) => {
  await show(page, "molecules-menubar--rest");
  const [file, edit] = ["File", "Edit"].map((name) => page.getByRole("menuitem", { name, exact: true }));
  await page.keyboard.press("Tab");
  await expect(file).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: /^New/ })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitem", { name: /^Undo/ })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^New/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
});

test("a navigation menu says which page this is, and opens a group of pages", async ({ page }) => {
  await show(page, "organisms-navigation-menu--rest");
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Prices" })).toHaveAttribute("aria-current", "page");
  const group = button(page, "Guides");
  await group.focus();
  await page.keyboard.press("Enter");
  await expect(group).toHaveAttribute("aria-expanded", "true");
  const first = page.getByRole("link", { name: /^First invoice/ });
  await expect(first).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(first).toHaveCount(0);
  await expect(group).toBeFocused();
});

test("an accordion opens one at a time, and the browser's own search finds what is closed", async ({ page }) => {
  await show(page, "organisms-accordion--rest");
  const [when, change] = ["When is an invoice late?", "Can I change one I’ve sent?"].map((name) => button(page, name));
  await expect(when).toHaveAttribute("aria-expanded", "true");
  await change.press("Enter");
  await expect(change).toHaveAttribute("aria-expanded", "true");
  await expect(when).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".accordion-panel").first()).toHaveAttribute("hidden", "until-found");
});

test("a collapsible opens and closes, and says so", async ({ page }) => {
  await show(page, "organisms-collapsible--closed");
  const more = button(page, "More settings");
  const inside = page.getByLabel("Your reference");
  await expect(inside).toBeHidden();
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(inside).toBeVisible();
  await more.click();
  await expect(inside).toBeHidden();
});

test("a toggle stays on until it is pressed again, and a button whose menu is open doesn't look like one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // A colour that is there at once, not on its way.
  const ground = () => page.locator(".button").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  await show(page, "atoms-toggle--off");
  const pin = button(page, "Pin");
  const off = await ground();
  await pin.press("Space");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  expect(await ground()).not.toBe(off);
  await pin.press("Space");
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await show(page, "molecules-menu--open");
  expect(await ground()).toBe(off);
});

test("one of a toggle group is on at a time, and the arrow keys go along it", async ({ page }) => {
  await show(page, "molecules-toggle-group--rest");
  const [day, week, month] = ["Day", "Week", "Month"].map((name) => button(page, name));
  await week.focus();
  await page.keyboard.press("ArrowRight");
  await expect(month).toBeFocused();
  await expect(week).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(month).toHaveAttribute("aria-pressed", "true");
  await expect(week).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("ArrowRight");
  await expect(day).toBeFocused();
});

test("a toolbar is one stop for the keyboard, and the arrow keys reach all that is in it", async ({ page }) => {
  await show(page, "organisms-toolbar--rest");
  const bar = page.getByRole("toolbar", { name: "Invoices" });
  await page.keyboard.press("Tab");
  const reached: (string | null | undefined)[] = [];
  for (let i = 0; i < 6; i++) {
    reached.push(await page.evaluate(() => document.activeElement?.textContent));
    await page.keyboard.press("ArrowRight");
  }
  expect(reached).toEqual(["All", "Paid", "Late", "Export", "Delete", "Help"]);
  await expect(bar.getByRole("button", { name: "Delete" })).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Tab");
  expect(await bar.evaluate((el) => el.contains(document.activeElement))).toBe(false);
});

test("an avatar says whose it is, by its picture and by its letters", async ({ page }) => {
  await show(page, "atoms-avatar--picture");
  await expect(page.getByRole("img", { name: "Ada Lovelace" })).toHaveJSProperty("tagName", "IMG");
  await show(page, "atoms-avatar--letters");
  await expect(page.getByRole("img", { name: "Ada Lovelace" })).toHaveText("AL");
});

test("a meter and progress are filled as far as they say", async ({ page }) => {
  for (const [id, role, name, now] of [["molecules-meter--rest", "meter", "Space used", 64], ["molecules-progress--known", "progressbar", "Sending your invoices", 40]] as const) {
    await show(page, id);
    await expect(page.getByRole(role, { name })).toHaveAttribute("aria-valuenow", String(now));
    const share = await page.locator(".amount-filled").evaluate((el) => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width);
    expect(share).toBeCloseTo(now / 100, 2);
  }
});

test("progress that nobody knows goes back and forth, and stands in the middle for less motion", async ({ page }) => {
  await show(page, "molecules-progress--unknown");
  await expect(page.getByRole("progressbar", { name: "Sending your invoices" })).not.toHaveAttribute("aria-valuenow");
  const where = () => page.locator(".progress-filled").evaluate((el) => {
    const [piece, line] = [el, el.parentElement!].map((e) => e.getBoundingClientRect());
    return { left: Math.round(piece.left - line.left), right: Math.round(line.right - piece.right), tall: piece.height };
  });
  const { left, tall } = await where();
  expect(tall).toBeGreaterThan(0);
  await expect.poll(async () => (await where()).left).not.toBe(left);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await where();
  expect(still.left).toBe(still.right);
});

test("a scroll area is scrolled by keyboard, and its bar goes with it", async ({ page }) => {
  await show(page, "organisms-scroll-area--rest");
  const bar = async () => (await page.locator(".scroll-area-thumb").boundingBox())!.y;
  const before = await bar();
  await page.keyboard.press("Tab");
  await page.keyboard.press("End");
  await expect(page.getByText("Keep a copy of each")).toBeInViewport({ ratio: 1 });
  await expect.poll(bar).toBeGreaterThan(before + 20);
});

test("a separator says which way it lies", async ({ page }) => {
  for (const way of ["horizontal", "vertical"]) {
    await show(page, `atoms-separator--${way}`);
    await expect(page.getByRole("separator").first()).toHaveAttribute("aria-orientation", way);
  }
});
