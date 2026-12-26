// An example that shows nothing says why, by its address, and isn't waited for twice.
import { expect, test } from "@playwright/test";
import { openBrowser } from "../../skills/figma-design-system/scripts/browser.mjs";

const page = (html: string) => `data:text/html,${encodeURIComponent(`<!doctype html><title>story</title>${html}`)}`;
const how = { root: ".chip", dark: "computer" } as const;

test("a story that fails is told in the words Storybook shows in its place, at once", async () => {
  const browser = await openBrowser();
  const from = Date.now();
  const failed = page('<body class="sb-show-errordisplay"><div class="chip"></div><h1 id="error-message">Cannot read properties of undefined</h1>');
  await expect(browser.show(failed, how)).rejects.toThrow(/^data:.* shows an error: Cannot read properties of undefined$/);
  expect(Date.now() - from).toBeLessThan(8000);
  await browser.close();
});

test("a story without the part's element says which, and where that is written; the second time without a wait", async () => {
  const browser = await openBrowser();
  const empty = page('<div class="chips"></div>');
  await expect(browser.show(empty, how)).rejects.toThrow(/ shows no \.chip\. Check "root" in its map\.$/);
  const from = Date.now();
  await expect(browser.sized(empty, how)).rejects.toThrow(/ shows no \.chip\./);
  await expect(browser.show(empty, how)).rejects.toThrow(/ shows no \.chip\./);
  expect(Date.now() - from).toBeLessThan(8000);
  // Another part's element in the same story is still looked for.
  await (await browser.show(empty, { ...how, root: ".chips" })).close();
  await browser.close();
});

/** A page as Storybook leaves it at first: the story is there, and only when its `play` is over does the channel say so. */
const story = (html: string, then = "", ms = 300) => page(`${html}<script>
  const said = {};
  window.__STORYBOOK_ADDONS_CHANNEL__ = { last: (name) => said[name] };
  ${ms ? `setTimeout(() => { ${then}; said.storyRendered = ["chip"]; }, ${ms})` : ""}
</script>`);

test("the dark theme is turned on once a story is rendered: a decorator's effect, which may set the light one, runs only then", async () => {
  const browser = await openBrowser();
  const light = 'document.documentElement.setAttribute("data-mode", "day")';
  const shown = await browser.show(story('<div class="chip"></div>', light), { root: ".chip", dark: { attribute: "data-mode", on: "night", off: "day" }, theme: "Dark" });
  await shown.waitForFunction(() => (globalThis as { __STORYBOOK_ADDONS_CHANNEL__?: { last(name: string): unknown } }).__STORYBOOK_ADDONS_CHANNEL__?.last("storyRendered"));
  expect(await shown.locator("html").getAttribute("data-mode")).toBe("night");
  await browser.close();
});

test("a look its story makes with a play function is shown as it is when that has ended; one that fails or doesn't end is told", async () => {
  const browser = await openBrowser();
  const sent = 'document.querySelector(".chip").textContent = "Sent"';
  const shown = await browser.show(story('<p class="chip">Fill it in</p>', sent), how);
  expect(await shown.locator(".chip").textContent()).toBe("Sent");
  // As the testing library writes it: in colours for a terminal, with the whole page after it.
  const fails = String.raw`said.playFunctionThrewException = [{ message: "\u001b[31mUnable to find a label with the text of: Email\u001b[39m\n\n<body>" }]`;
  await expect(browser.show(story('<p class="chip">Fill it in</p>', fails), how)).rejects.toThrow(/play function would have it: Unable to find a label with the text of: Email$/);
  await expect(browser.show(story('<p class="chip">Fill it in</p>', "", 0), how)).rejects.toThrow(/hasn't finished/);
  await browser.close();
});

test("a state's attribute is put on what can have the keyboard, and on what is round that up to the part's own element", async () => {
  const browser = await openBrowser();
  const boxes = '<div class="chips"><label class="chip"><span><input type="checkbox"></span><b>New</b></label></div>';
  const shown = await browser.show(page(boxes), { ...how, force: [{ selector: ".chip", states: ["hover", "[data-hovered]", '[data-state="on"]'] }] });
  const has = (css: string) => shown.locator(css).evaluateAll((all) => all.map((e) => e.localName));
  expect(await has('[data-hovered][data-state="on"]')).toEqual(["label", "span", "input"]);
  expect(await has("[data-hovered], [data-state]")).toHaveLength(3);
  // With no state of CSS's own beside it, and with nothing in it that takes the keyboard.
  await browser.show(page('<p class="chip"><b>New</b></p>'), { ...how, force: [{ selector: ".chip", states: ["[data-open]"] }] });
  expect(await has("[data-open]")).toEqual(["p"]);
  await browser.close();
});

test("what a story doesn't take of what it is given is said: Storybook leaves it out, and the look would be the one before it", async () => {
  const browser = await openBrowser();
  const given = story('<div class="chip"></div>', 'said.storyPrepared = [{ args: { size: "medium", count: 2 }, argTypes: { size: { options: ["small", "medium"] }, count: {}, label: {} } }]', 10);
  const show = (args?: object) => browser.show(given, { ...how, args } as Parameters<typeof browser.show>[1]);
  await show({ size: "medium", count: 2, label: undefined });
  await expect(show({ sise: "small" })).rejects.toThrow(/ has no arg called "sise"\. It has "size", "count" and "label"\. Check "args" in its map\.$/);
  await expect(show({ size: "big" })).rejects.toThrow(/ doesn't take "big" for size, but "small" or "medium"\. Check "args" in its map\.$/);
  await expect(show({ label: "New" })).rejects.toThrow(/ doesn't take "New" for label\. Check "args" in its map\.$/);
  const none = story('<div class="chip"></div>', "said.storyPrepared = [{ args: {}, argTypes: {} }]", 10);
  await expect(browser.show(none, { ...how, args: { size: "small" } })).rejects.toThrow(/ has no arg called "size", nor any other\. Check "args" in its map\.$/);
  await browser.close();
});

/** A page that does with a story's args what Storybook does: it says what it has, and right after that draws it once with what it has by then. */
const open = (args: string, argTypes: string) => page(`<div id="storybook-root"></div><div class="sb-errordisplay"><p id="error-message"></p></div><script>
  const said = {}, heard = {};
  let args = ${args}, drawn = 0;
  const channel = window.__STORYBOOK_ADDONS_CHANNEL__ = {
    last: (name) => said[name],
    on: (name, then) => void (heard[name] ??= []).push(then),
    emit(name, it) {
      said[name] = [it];
      for (const then of heard[name] ?? []) then(it);
    },
  };
  channel.on("updateStoryArgs", async ({ storyId, updatedArgs }) => {
    args = { ...args, ...updatedArgs };
    await undefined;
    channel.emit("storyArgsUpdated", { storyId, args });
  });
  channel.emit("storyPrepared", { id: "chip", args, argTypes: ${argTypes} });
  const now = args;
  setTimeout(() => {
    if (now.label === "?!") {
      document.body.className = "sb-show-errordisplay";
      document.querySelector("#error-message").textContent = "It can't say that.";
      return channel.emit("storyThrewException", {});
    }
    document.querySelector("#storybook-root").innerHTML = '<div class="chip"></div>';
    document.querySelector(".chip").textContent = JSON.stringify([++drawn, now]);
    channel.emit("storyRendered", "chip");
  }, 60);
</script>`);

test("what an address can't carry is given to the story itself, before it is drawn", async () => {
  const browser = await openBrowser();
  const url = open('{ label: "New", padding: "none" }', '{ label: {}, padding: { options: ["none", "600"] }, "[removable]": {} }');
  const show = async (args?: object) => JSON.parse((await (await browser.show(url, { ...how, args } as Parameters<typeof browser.show>[1])).locator(".chip").textContent())!);
  expect(await show({ label: "New" })).toEqual([1, { label: "New", padding: "none" }]);
  expect(await show({ label: "Save & close", padding: "600", "[removable]": true })).toEqual([1, { label: "Save & close", padding: "600", "[removable]": true }]);
  await expect(show({ label: "50%", padding: "800" })).rejects.toThrow(/ doesn't take "800" for padding, but "none" or "600"\. Check "args" in its map\.$/);
  await expect(show({ label: "50%", colour: "red" })).rejects.toThrow(/ has no arg called "colour"\. It has "label", "padding" and "\[removable\]"\./);
  // Its address doesn't say these, so they are said beside it; and one that shows nothing is remembered with what it was given.
  await expect(show({ label: "?!", padding: "none", "[removable]": true })).rejects.toThrow(/%3E, given label: "\?!" and \[removable\]: true, shows an error: It can't say that\.$/);
  await expect(show({ label: "?!" })).rejects.toThrow(/%3E, given label: "\?!", shows an error: It can't say that\.$/);
  await expect(browser.show(url, { ...how, root: ".chop", args: { label: "Save, close" } })).rejects.toThrow(/%3E, given label: "Save, close", shows no \.chop\./);
  expect(await show({ label: "!?" })).toEqual([1, { label: "!?", padding: "none" }]);
  expect(await show()).toEqual([1, { label: "New", padding: "none" }]);
  await browser.close();
});

test("a root that is a plain tag is looked for in the story, not in what Storybook keeps in each page for itself", async () => {
  const browser = await openBrowser();
  const own = '<div class="sb-preparing-docs sb-wrapper"><button>Set string</button></div><div class="sb-nopreview sb-wrapper"><h1>No Preview</h1></div><div class="sb-errordisplay sb-wrapper"><h1 id="error-message"></h1></div>';
  for (const [root, html] of [["button", "<button>Save</button>"], ["h1", "<h1>Welcome</h1>"]]) {
    const shown = await browser.show(page(`${own}<div id="storybook-root">${html}</div>`), { ...how, root });
    expect(await shown.locator(root).first().textContent()).toBe(html.replace(/<.*?>/g, ""));
  }
  await browser.close();
});
