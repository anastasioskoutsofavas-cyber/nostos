# The starter

<!-- in the repository -->
> This page is written for the download: [`nostos-starter.zip`](https://github.com/anastasioskoutsofavas-cyber/nostos/releases/latest) has the plugin and the skill at the places it names. Here in the repository they stand beside this folder, in [`plugin`](../plugin) and [`skills`](../skills/figma-design-system).

<!-- in both -->
Every element of [Base UI](https://base-ui.com) as a plain part in React, all 40 of them. One file holds every colour, in light and dark, the sizes and letters the parts share, and how they move. Take it, rename it, make it yours, in Figma or in the code.

They stand in the order of atomic design, here, in the Storybook and in Figma. Under them all are the tokens, in `src/tokens.css`. Atoms are the smallest parts, molecules are made of those, and organisms are whole pieces of a page.

- **Atoms:** button, toggle, input, checkbox, radio, switch, avatar, separator, tooltip
- **Molecules:** field, password field, number field, OTP field, select, combobox, autocomplete, listbox, checkbox group, radio group, slider, toggle group, tabs, menu, context menu, menubar, preview card, toast, meter, progress
- **Organisms:** form, fieldset, toolbar, navigation menu, accordion, collapsible, scroll area, dialog, alert dialog, drawer, popover

Listbox and password field are still previews in Base UI, so a later version may change them.

Each works by keyboard, passes an accessibility check in both themes, and holds up down to the narrowest phone. The first page of the Storybook shows them all at once: change a token, and see it everywhere.

## Draw it in Figma

You can do this before you install anything.

1. In the Figma desktop app, open a new, empty design file. A free account will do.
2. Choose Plugins, Development, Import plugin from manifest, and pick `figma/plugin/manifest.json`. You do this once.
3. Run the plugin, choose the folder `figma/kit`, read the list, and press Draw. Keep Figma in sight until it is done: it pauses a plugin while its window is covered.

This one is to try it out. Before a drawing you want to keep, give the project its own name: `project` in `figma/settings.mjs`. Then make the kit again, as under [From the code to Figma](#from-the-code-to-figma). Figma knows a file by that name, so another name later means another file.

## Run it

You need [Node](https://nodejs.org), version 22.12 or later. Keep it in git from the start: each kit you make names the commit it came from.

```sh
git init
git add .
git commit -m "My own copy"
npm install
npx playwright install chromium   # once: the browser that measures the parts
npm run storybook
```

## From Figma to the code

1. Change something in the drawn file: a colour, a size, a corner, a whole new look of a part.
2. In the plugin, press Your changes, then Copy. If you closed the plugin in between, choose `figma/kit` first.
3. Open this folder with Claude Code, or another agent that reads skills, and paste it. The skill is in `.claude/skills`.

It says each change in the code's own names, and where it would go, and asks. Nothing is written before your yes.

## From the code to Figma

1. Change `src/tokens.css`, or a part, and commit it.
2. `npm run build-storybook`, then `npm run kit`. It takes a minute or two. Commit `figma/kit` too: whoever draws it then needs nothing but this folder. In a team, do this on your main branch only: git can't merge two kits that were made on two branches.
3. In the same Figma file, run the plugin, choose `figma/kit` again, and press Draw. It takes about a minute. What you changed in Figma stays as you made it.

The three times are variables in Figma too, to read and to change there. The curve they follow, `--ease`, is four numbers, and a variable holds one: it stays in the code.

## Another look

A look is one file, and `looks` holds three. **Paper** is the one you start with. **Ink** is black on white, with every line drawn and square corners. **Soft** is a cool grey ground, with round corners and one colour. To take one, put it in place of the tokens:

```sh
cp looks/ink.css src/tokens.css
```

It takes the place of your own values too, so commit those first. `git checkout src/tokens.css` brings them back.

Then take it to Figma as any other change in the code. The file you drew before follows.

## Use it in your app

Copy `src`, and install `@base-ui/react`. Load `src/tokens.css` and `src/base.css` once, then take a part from its file:

```tsx
import { Button } from "./src/button/Button";

<Button kind="primary">Save</Button>
```

- Give your app's root `isolation: isolate`. What opens then always stands over the page.
- Put `data-theme="dark"` on the page's root for the dark theme.
- A `className` you give a part comes beside its own.
- For a link that looks like a button, give the link the button's class: `<a className="button" data-kind="primary" href="/prices">See the prices</a>`.
- The words a part says by itself, such as Close, can be given to it in another language. The page In another language, under Start in the Storybook, shows them.
- In Next.js, load the two files in your root layout. The parts that need `"use client"` have it.

## What is where

| Where | What it is |
| --- | --- |
| `src/tokens.css` | Every colour, the sizes and letters the parts share, and how they move |
| `src/base.css` | The font, and the page itself |
| `looks` | Three looks, each one file to put in place of `src/tokens.css` |
| `src/button` and the others | A part: its component and its CSS |
| `stories` | The examples of each part, for Storybook. The kit is measured from them |
| `figma/settings.mjs` | Your project's name, and where the skill finds its code and its Storybook |
| `figma/parts` | What a browser can't tell about a part: its names, its looks, the words that can be changed |
| `figma/kit` | What the plugin draws. `npm run kit` makes it; don't change it by hand |

## Licences

MIT. The font, Inter, is under the SIL Open Font License: `src/inter-OFL.txt`. The file here has the letters of western and central Europe and of Greek. For Cyrillic or Vietnamese, put the whole of [Inter](https://rsms.me/inter/) in place of `src/inter.woff2`.
