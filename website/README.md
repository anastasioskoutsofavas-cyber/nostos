# The website

Every part of the starter at work, as you write it and as Figma has it; its tokens to change on the page; and its Storybook.

```sh
npm run build           # the starter's Storybook, which the website shows
npm run build:website   # into website/dist
npm run website         # to see it, at http://localhost:4500/nostos/
```

| Here | What it is |
| --- | --- |
| `parts.ts` | Reads everything the pages say of a part from the starter itself: its props, states and files, and what the kit draws of it in Figma |
| `examples` | One example of each part, the one its page shows at work and gives the code of |
| `pages` | The pages, drawn once, when the website is built |
| `live` | What comes to life in the browser: each piece on its own, when it comes near. `look.ts` is the look a visitor makes |
| `style` | The page's own style. The parts bring theirs |
| `pictures/figma` | Each component as Figma exported it. Its height and width are in `figma.json`, with a mark of the component it was drawn from |
| `fonts` | The open fonts to choose from, each with its licence. The website asks nothing of anyone else |

A new part in the starter needs its place in the list of the starter's README, an example here and its picture from Figma: a test names what is missing. So does it when a component changes, and its picture is no longer what Figma would draw.
