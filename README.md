```text
   ███╗   ██╗ ██████╗ ███████╗████████╗ ██████╗ ███████╗
   ████╗  ██║██╔═══██╗██╔════╝╚══██╔══╝██╔═══██╗██╔════╝
   ██╔██╗ ██║██║   ██║███████╗   ██║   ██║   ██║███████╗
   ██║╚██╗██║██║   ██║╚════██║   ██║   ██║   ██║╚════██║
   ██║ ╚████║╚██████╔╝███████║   ██║   ╚██████╔╝███████║
   ╚═╝  ╚═══╝ ╚═════╝ ╚══════╝   ╚═╝    ╚═════╝ ╚══════╝

   code ──●─────────────────◄►─────────────────●── figma
          From your code to Figma, and home again
```

# Nostos

It draws the design system in your code as a real Figma file: variables, text styles, and components with their variants, properties and slots. What you change there goes back to your code as the few lines it is.

It works on a free Figma account. It is free itself, and its tools upload nothing.

**[See it at work](https://tasos.outboxed.net/nostos/):** every part as you write it and as Figma has it, its tokens to change on the page, and [its Storybook](https://tasos.outboxed.net/nostos/storybook/).

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pictures/round-trip.png">
  <img src="pictures/round-trip.gif" width="1280" alt="In Figma, the colour accent goes from black to purple, and every button follows. The plugin says that one change in words. In the code, one line is another, and the page has the new colour.">
</picture>

*The starter, drawn in Figma. The six seconds the plugin takes to look through the file are cut out. [The whole circle](https://tasos.outboxed.net/nostos/#how), from the download to the way back, is a film of 2:38.*

## Start from nothing

The starter is every element of [Base UI](https://base-ui.com) as a plain part in React, all 40 of them, from a button to a navigation menu. One file holds every colour, in light and dark, the sizes and letters the parts share, and how they move. Two more looks come with it, each one file as well. In Figma they are real components, with every look, property and slot they have. It is yours to change: [its own README](starter/README.md) says how.

1. Download `nostos-starter.zip` from the [latest release](https://github.com/anastasioskoutsofavas-cyber/nostos/releases/latest) and unpack it.
2. **Draw it.** In the Figma desktop app, open a new, empty design file. Choose Plugins, Development, Import plugin from manifest, and pick `figma/plugin/manifest.json`. Run the plugin, choose the folder `figma/kit`, read the list and press Draw.
3. **Keep it.** In the unpacked folder: `git init`, `git add .` and `git commit -m "My own copy"`. Each kit you make names the commit it came from.
4. **Run it.** `npm install`, then `npx playwright install chromium`, the browser that measures your parts. Then `npm run storybook`: its first page shows every part.

This first drawing is to try it out. Before one you want to keep, give the project its own name, `project` in `figma/settings.mjs`, and make the kit again. Figma knows a file by that name.

Now change something in Figma, such as the variable `accent` in Colour light, and take it home. Every main button follows; under the pointer it has a colour of its own, `accent-soft`.

1. In the plugin, press Your changes, then Copy. If you closed the plugin in between, choose `figma/kit` first.
2. Open the folder with Claude Code, or another agent that reads skills, and paste it.
3. It says what would change, and where, and asks. After your yes, one line in `src/tokens.css` is another, and you see each part it changed before and after.

It works the other way too: change the code, ask the agent to make the kit again, and draw it in the same file. What you changed in Figma stays as you made it. Commit the kit with your code, and whoever draws it needs nothing but the folder. In a team, make it on your main branch only: git can't merge two that were made on two branches.

## Bring your own

You need React components in a Storybook, with their colours and sizes as CSS variables, in a git repository. One theme is enough. Your parts are measured in a browser, which comes with Playwright: if your project doesn't have it, your agent asks before it installs it.

1. Put the skill in your project: `npx skills add anastasioskoutsofavas-cyber/nostos`, or unpack `figma-design-system.zip` into `.claude/skills`. That installer isn't ours: it sends anonymous usage data unless you set `DISABLE_TELEMETRY=1`.
2. Ask your agent: "Draw my design system in Figma." It finds your tokens and your examples, says what it thinks each part is made of, and asks. A look that your Storybook doesn't show yet needs an example. It writes that too, and names every file it wrote.
3. Draw it with the plugin, from `nostos-plugin.zip`: choose the folder `figma/kit` that the agent made. Commit that folder with your code.

## What it can't do yet

- Take a layer you add in Figma, or a whole new part, back to the code. It names them, and you say what they are
- Read components in anything but React, or, without a small reader of your own, tokens that never become CSS variables
- Draw a picture, in a part or behind it, a gradient that goes round, or what your CSS adds with `::before`, such as some focus rings. It says so instead
- Use one variable with a light and a dark mode. Figma's free plan has none, so each theme has its own variables, and each part a look for each
- Run by itself. You choose when to draw, and when to take something home

## What is in here

| Folder | What it is |
| --- | --- |
| [`starter`](starter) | The parts, their Storybook, and the kit made from them |
| [`plugin`](plugin) | The Figma plugin that draws a kit and lists what you changed |
| [`skills/figma-design-system`](skills/figma-design-system) | The skill that measures your parts in a browser, writes the kit, and takes your changes home |
| [`website`](website) | A page for each part: at work, in code and in Figma |

To work on it yourself, with [Node](https://nodejs.org) 26:

```sh
npm ci && npm ci --prefix starter
npx playwright install chromium webkit firefox
npm run build && npm run build:website
npm test
npm run test:browser
```

The plugin asks Figma for no network access. The scripts run on your computer and upload nothing. The agent you use reads your code under its own terms.

Made by [Anastasios Koutsofavas](https://tasos.outboxed.net). MIT licence. Not affiliated with Figma or Base UI.
