// The starter's code, for whoever copies it into an app of their own.
import { expect, test } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";
import { classes } from "../starter/src/classes.ts";
import { show, starter } from "./starter.ts";

const read = (file: string) => readFileSync(`${starter}src/${file}`, "utf8");
const files = readdirSync(`${starter}src`, { recursive: true, encoding: "utf8" });
const parts = files.filter((file) => file.endsWith(".tsx"));

/** The places in a part's code that are what is looked for. */
function places(file: string, is: (node: ts.Node) => boolean) {
  const all: string[] = [];
  const look = (node: ts.Node) => {
    if (is(node)) all.push(`${file}: ${node.getText()}`);
    ts.forEachChild(node, look);
  };
  look(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return all;
}

test("src is all an app needs, with the font, and asks for nothing but React and Base UI", async ({ page }) => {
  const asked = files.filter((file) => /\.tsx?$/.test(file)).flatMap((file) => [...read(file).matchAll(/^import .*?"([^"]+)";$/gm)].map(([, from]) => ({ file, from })));
  const packages = asked.filter(({ from }) => !from.startsWith(".")).map(({ from }) => from.split("/").slice(0, from.startsWith("@") ? 2 : 1).join("/"));
  expect([...new Set(packages)].sort()).toEqual(["@base-ui/react", "react"]);
  const inside = asked.filter(({ from }) => from.startsWith(".")).map(({ file, from }) => join(dirname(file), from));
  expect(inside.filter((path) => !["", ".ts", ".tsx"].some((ending) => files.includes(path + ending)))).toEqual([]);
  const loads = files.filter((file) => file.endsWith(".css")).flatMap((file) => [...read(file).matchAll(/url\("?([^")]+)"?\)/g)].map(([, url]) => ({ file, url })));
  expect(loads.length).toBeGreaterThan(0);
  expect(loads.filter(({ file, url }) => !url.startsWith("./") || !existsSync(`${starter}src/${dirname(file)}/${url}`))).toEqual([]);
  await show(page, "start--all-together");
  expect(await page.evaluate(async () => (await document.fonts.ready, [...document.fonts].map((f) => `${f.family}: ${f.status}`)))).toContainEqual(expect.stringMatching(/^"?Inter"?: loaded$/));
});

test("a class someone gives a part comes beside its own", async ({ page }) => {
  expect(classes("switch-track", undefined)).toBe("switch-track");
  expect(classes("switch-track", "wide")).toBe("switch-track wide");
  const given = classes("switch-track", (state: { checked: boolean }) => (state.checked ? "green" : undefined));
  expect([true, false].map((checked) => typeof given === "function" && given({ checked }))).toEqual(["switch-track green", "switch-track"]);
  // A tag that takes someone's props, and names its class as if theirs had none.
  const alone = (node: ts.Node) =>
    ts.isJsxAttributes(node) &&
    node.properties.some((p) => ts.isJsxSpreadAttribute(p) && p.expression.getText() === "props") &&
    node.properties.some((p) => ts.isJsxAttribute(p) && p.name.getText() === "className" && p.initializer && ts.isStringLiteral(p.initializer));
  expect(parts.flatMap((file) => places(file, alone))).toEqual([]);
  await show(page, "start--all-together");
  await expect(page.locator("form")).toHaveClass("form start-sheet");
});

test("a link that takes the button's class looks like one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // Colours that are there at once, not on their way.
  await show(page, "actions-button--as-a-link");
  const other = await page.getByRole("link", { name: "See the prices" }).evaluate((link) =>
    ["primary", "secondary", "quiet"].flatMap((kind) => {
      const button = document.createElement("button");
      button.className = "button";
      button.textContent = link.textContent;
      link.after(button);
      link.parentElement!.style.font = "300 10px / 12px serif";
      link.dataset.kind = button.dataset.kind = kind;
      const [a, b] = [link, button].map((el) => getComputedStyle(el));
      const seen = ["width", "height", "padding", "border", "border-radius", "background-color", "color", "font", "letter-spacing", "text-decoration-line"];
      return seen.filter((name) => a.getPropertyValue(name) !== b.getPropertyValue(name)).map((name) => `${kind}: ${name} is ${a.getPropertyValue(name)}, a button's ${b.getPropertyValue(name)}`);
    }),
  );
  expect(other).toEqual([]);
});

test("what someone presses or types in keeps its own colour and letters among other words, as it does in Figma", async ({ page }) => {
  await show(page, "start--all-together");
  const taken = await page.locator("#storybook-root").evaluate((root) => {
    const all = [...root.querySelectorAll<HTMLElement>("button, input")].filter((el) => el.checkVisibility());
    const looks = () => all.map((el) => [el.className || el.tagName, getComputedStyle(el).color, getComputedStyle(el).font].join(", "));
    const were = looks();
    root.style.color = "rgb(1, 2, 3)";
    root.style.font = "300 10px / 12px serif";
    return { of: all.length, by: looks().filter((look, i) => look !== were[i]) };
  });
  expect(taken.of).toBeGreaterThan(30);
  expect([...new Set(taken.by)]).toEqual([]);
});

test("every part gives out the type of its props, for whoever builds on it", () => {
  const inFolders = parts.filter((file) => file.includes("/"));
  const lacking = inFolders.flatMap((file) => [...read(file).matchAll(/^export const ([A-Z]\w*) = \((?!\))/gm)].filter(([, name]) => !new RegExp(`^export type ${name}Props\\b`, "m").test(read(file))).map(([, name]) => name));
  expect(lacking).toEqual([]);
});

test("a part that a server can't make by itself says so, for a page that is made on one", () => {
  // From there no function can be handed to Base UI, and nothing is kept from one render to the next. An id is.
  const forTheBrowser = (node: ts.Node) => {
    if (ts.isCallExpression(node)) return /(^|\.)use(?!Id$)[A-Z]\w*$/.test(node.expression.getText());
    if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return false;
    let up = node.parent;
    while (ts.isConditionalExpression(up) || ts.isParenthesizedExpression(up)) up = up.parent;
    return ts.isJsxExpression(up);
  };
  const asked = parts.filter((file) => places(file, forTheBrowser).length);
  expect(asked.length).toBeGreaterThan(5);
  expect(asked.filter((file) => !read(file).startsWith('"use client";\n'))).toEqual([]);
});
