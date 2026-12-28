# Nostos, the Figma plugin

It draws a design system in Figma from a kit: real variables, text styles, components, variants, properties and slots, each part built from copies of smaller ones. The kit comes from your code, made by the [figma-design-system skill](https://github.com/anastasioskoutsofavas-cyber/nostos/tree/main/skills/figma-design-system). What you change in the file goes back to the code by the same skill.

## What it needs

- A kit: a folder with `kit.json` and `pictures`. The starter has one ready to draw, in `figma/kit`: it is [`nostos-starter.zip`](https://github.com/anastasioskoutsofavas-cyber/nostos/releases/latest/download/nostos-starter.zip)
- A free Figma account and the Figma desktop app
- The fonts your design system uses. If Figma can't find one, the plugin says which and draws nothing, rather than use another

## Five steps

1. Get it, once: download `nostos-plugin.zip` from the [latest release](https://github.com/anastasioskoutsofavas-cyber/nostos/releases/latest) and unpack it. The starter has it already, in `figma/plugin`. To build it yourself, run `npm install` and `npm run build:plugin` in [the repository](https://github.com/anastasioskoutsofavas-cyber/nostos).
2. In the Figma desktop app, open a new, empty design file. In the menu, choose Plugins, Development, Import plugin from manifest, and pick `manifest.json` in this folder. You do this once too.
3. Run it: Plugins, Development, Nostos. Choose the kit's folder. The button in the file window may say Upload; the files only go to the plugin's own window.
4. Read what it will do, then press Draw.
5. Press Check, which lists every value that isn't tied to a variable and why. Then press Compare, which measures each part and shows it beside its picture from the code. A width that is a pixel or two off can be the letters: Figma brings its own copy of a font, and its Inter, for one, is older than the one Google serves.

## Drawing again

Make a new kit when the code changes, and choose it in the same file. The plugin finds what it drew before, even if you renamed or moved it, and lists what differs. A renamed token keeps its row in the Foundations.

Nothing is deleted. A layer that the code no longer has in a part is hidden, so that the part looks as it does there, and is shown again if the code has it back. A whole part, a look, a property, a text style or a token that has left the code is listed and stays, as your designs may use it: delete it when you no longer need it. A token's row in the Foundations says so too.

What you changed stays as you made it: a colour, a size, a layer you hid or deleted in a part. The list says each, and what the code has there by now. What you add yourself stays too: a layer in a part, another link in a slot, a copy, a look of a part, a token. Only what the plugin finds its way by goes back to how the code has it: a layer you moved into another box, a look you took out of its part, or a token you deleted, which is made again. The list says that before you press Draw.

On the page, what you moved stays where you put it: a look, a part, an example or a group of tokens. It goes back among the others only when something new would lie over it. The rest is laid out as in a new file, and makes room for what has grown. A note you put beside a part goes with it. A whole part can stand anywhere, on any page. One you left in its section goes to another when the code does that.

If a Draw is stopped halfway, choose the kit again: the next one finishes it.

## Your changes

Press Your changes to see what you changed since the file was drawn, in words. If you closed the plugin in between, choose the kit's folder first. Copy the list or save it as a file, and give it to Claude Code, or another agent that has the skill, in your project. It asks before it writes anything. Once the code has your changes, make the kit again and draw it here: they are the code's own from then on, and your designs go on using them.

Below those is what only Figma has, such as a layer you added or a description. It stays in the file.

To have the code's values again, press Put the code's values back. It lists what goes and asks first. Undo in Figma brings yours back.

## What it can't do yet

- Use one variable with a light and a dark mode. Figma's free plan has no modes, so there is a collection for each theme, and each part has a light and a dark look
- Keep Figma up to date by itself: you choose the new kit and press Draw
- Cut long words with dots where the part around them is a slot: Figma clips them
- Name every kind of change. A box you set to wrap, a layer you turned, a dashed line, the ends of a line, a blend mode or the space between paragraphs stays as you made it, but isn't in Your changes
- Tell you what you changed on a layer inside a copy, such as the colour of its words. It stays as you made it, but the list leaves it out, and Put the code's values back doesn't change it. If the code puts another kind of layer in the copy's place, it all goes, and the plan doesn't say so. What you change on the copy itself is in the list

## It sends nothing

The plugin asks Figma for no network access, so it can't send anything. What it draws is in your Figma file, which Figma keeps as it keeps any other.

MIT licence.
