# figma-design-system

A skill that turns the design system in your code into a kit that Figma can draw: your tokens as variables, your parts as components with variants, properties and slots. Its companion, the [Figma plugin](https://github.com/anastasioskoutsofavas-cyber/nostos/tree/main/plugin), does the drawing. What you then change in Figma comes back to your code.

Every size and colour is measured in a browser from your own examples, and tied to the token it comes from. Nothing is typed in by hand or guessed from a picture.

## What it needs

- React components with a Storybook, built or running (version 7 or later)
- Tokens as CSS variables, set on `:root`. They are read from the browser, so any colour format CSS has will do
- One theme, or a light and a dark one. The dark one is turned on by a class or an attribute on the page's root, such as `class="dark"` or `data-theme="dark"`, or by the computer's own setting (`prefers-color-scheme`)
- A font Figma can load, such as one from Google Fonts or one installed on your computer, named in your CSS. If your CSS names only the computer's own (`system-ui, Arial`), the agent asks which font to draw it in, such as Inter, and the drawing says which you chose
- The project in git, because the kit names the commit it describes
- Node 22 or later, and Playwright in the project: `npm install --save-dev @playwright/test && npx playwright install chromium`
- An agent that reads skills, such as Claude Code
- For drawing: a free Figma account, the Figma desktop app, and the plugin, `nostos-plugin.zip` in the [latest release](https://github.com/anastasioskoutsofavas-cyber/nostos/releases/latest)

## Five steps

1. Put this folder in your project, at `.claude/skills/figma-design-system`, or where your agent looks for skills.
2. Ask for it: "Draw my design system in Figma."
3. The agent finds your tokens and examples, then says what it thinks each part is made of, and names the files it wrote for that. Correct it and say yes: this is the part a browser can't tell it.
4. It writes a folder called `kit`, and tells you which tokens Figma can't hold, and why.
5. Open the plugin in a new, empty Figma file, choose that folder, and press Draw.

When the code changes, make the kit again and draw again in the same file. The plugin lists what differs and changes only that. What you changed or added in the file yourself stays.

Anyone in the team can make it. Two kinds of computer draw the same letters a little differently, so the pictures may change with the computer. The rest of the kit changes only with the code.

In a team, make it on your main branch only, after a merge: one person does, or your CI. It is one large file that names its commit, so git can't merge two that were made on two branches. If you have two, take either one and make it again.

## From Figma back to the code

1. Change what you like in the drawn file: a colour, a size, which token a part takes, a text style. Make a new token, or double a look of a part and give it a name of its own.
2. In the plugin, press Your changes. It lists them in words. If you closed the plugin in between, choose the kit's folder first. Press Copy, or Save as a file.
3. Give that to the agent. It says each change in your code's own names and where it would go, and asks. Nothing is written before your yes.
4. A colour or a size is written in your stylesheet by a script, and no other line changes. What is in a part itself, the agent writes.
5. Everything is measured again. You hear what has arrived, what isn't there yet, and what else changed on the way, with a picture of each changed look before and after.

Commit it, make the kit and draw it in the same file. What was yours is the code's from then on, and your designs go on using it.

If the code changed the same thing meanwhile, you see both values and choose.

## What it can't do yet

- Read tokens that never become CSS variables, such as ones in a token file or in JavaScript, without a small reader of your own
- Read components in anything but React
- Draw a picture behind a part, a gradient that goes round, a shadow under words, or what the CSS adds before or after an element (`::before`), such as some focus rings: it notes them instead
- Keep Figma up to date by itself: making the kit and drawing it are yours to start
- Take a layer you add to a part, or a whole new part, back to the code. The list names them, for you to say what they are

## Your code stays with you

The scripts run on your computer and open your examples in a browser there. They write the kit's folder, and with your yes the values you changed. They upload nothing. The agent you use reads your code under its own terms.

MIT licence.
