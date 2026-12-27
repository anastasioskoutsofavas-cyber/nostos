// On the narrowest phone, nothing runs out of its box or off the page: neither the words of the examples nor longer ones.
// And in the lowest window, what opens over the page can still be read to its end.
import { expect, test } from "@playwright/test";
import { show, stories } from "./starter.ts";

test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });

const longer = {
  "their own words": (words: string) => words,
  "words three times as long": (words: string) => `${words} ${words} ${words}`,
  // Such as an address, or the name of a file.
  "one long word": (words: string) => `${words} ${words}`.replaceAll(" ", "_"),
};

for (const [name, make] of Object.entries(longer)) {
  test(name, async ({ page }) => {
    const out: string[] = [];
    let changed = 0;
    for (const id of stories) {
      await show(page, id);
      // Not what only a screen reader hears, nor the letters in place of a picture, which are never more than two.
      const shown = await page.evaluateHandle(() => {
        const all: Text[] = [];
        const walk = document.createTreeWalker(document.querySelector(".sb-show-main")!, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const el = walk.currentNode.parentElement!;
          const { width, height } = el.getBoundingClientRect();
          if (walk.currentNode.textContent!.trim() && el.checkVisibility() && width > 1 && height > 1 && !el.closest("script, style, .sb-wrapper, [role=img]")) all.push(walk.currentNode as Text);
        }
        return all;
      });
      // What a button says, and what an example has round its part, are the words of who builds it: they have no such word.
      const words = await shown.evaluate((all) => all.map((t) => ({ text: t.textContent!.trim(), builder: !t.parentElement!.className || t.parentElement!.closest("button") !== null })));
      const now = words.map(({ text, builder }) => (name === "one long word" && builder ? text : make(text)));
      if (name !== "their own words") await shown.evaluate((all, now) => all.forEach((t, i) => void (t.textContent = now[i])), now);
      changed += now.filter((text, i) => text !== words[i].text).length;
      // What stands beside something else finds its place again.
      await page.waitForTimeout(100);
      out.push(...(await shown.evaluate((all) => {
        const said = new Set<string>();
        const wide = document.documentElement.scrollWidth;
        if (wide > innerWidth) said.add(`the page is ${wide} wide`);
        for (const t of all) {
          const range = document.createRange();
          range.selectNodeContents(t);
          const lines = [...range.getClientRects()].filter((r) => r.width > 1);
          for (let el = t.parentElement; el && el !== document.body; el = el.parentElement) {
            const s = getComputedStyle(el);
            if (s.display === "inline" || s.display === "contents") continue;
            const box = el.getBoundingClientRect();
            const cut = s.overflowX !== "visible";
            const beside = lines.some((r) => r.left < box.left - 1 || r.right > box.right + 1);
            // Letters may be a little taller than their line.
            const over = lines.some((r) => r.top < box.top - 2 || r.bottom > box.bottom + 2);
            if ((beside && !(cut && s.textOverflow === "ellipsis") && !/auto|scroll/.test(s.overflowX)) || (over && !/auto|scroll/.test(s.overflowY))) {
              said.add(`"${t.textContent!.slice(0, 30)}" runs out of .${el.className || el.localName} ${beside ? "sideways" : "up or down"}`);
              break;
            }
            if (cut || /fixed|absolute/.test(s.position)) break;
          }
        }
        return [...said];
      })).map((s) => `${id}: ${s}`));
    }
    expect(out).toEqual([]);
    if (name !== "their own words") expect(changed).toBeGreaterThan(stories.length);
  });
}

// Such as the boxes of a code, which are empty at first: no words show that they run out.
test("no part is wider than the room it has", async ({ page }) => {
  const out: string[] = [];
  let seen = 0;
  for (const id of stories) {
    await show(page, id);
    const { all, wide } = await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>(".sb-show-main *")].filter((el) => {
        const { width, height } = el.getBoundingClientRect(), s = getComputedStyle(el);
        // What only a screen reader hears, what stands at a place of its own, and what lies in a line of words.
        return !el.closest("script, style, svg, .sb-wrapper") && el.checkVisibility() && width > 1 && height > 1 && !/fixed|absolute/.test(s.position) && !/inline$|contents/.test(s.display);
      });
      const wide = all.filter((el) => {
        const round = el.parentElement!, s = getComputedStyle(round), box = round.getBoundingClientRect(), { left, right } = el.getBoundingClientRect();
        if (/auto|scroll|hidden|clip/.test(s.overflowX) || s.display === "contents") return false;
        const [start, end] = [box.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), box.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight)];
        return left < start - 1 || right > end + 1;
      });
      return { all: all.length, wide: wide.map((el) => `.${el.className || el.localName} in .${el.parentElement!.className || el.parentElement!.localName}`) };
    });
    seen += all;
    out.push(...new Set(wide.map((s) => `${id}: ${s}`)));
  }
  expect(out).toEqual([]);
  expect(seen).toBeGreaterThan(stories.length * 3);
});

test("the lowest window", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  const out: string[] = [];
  for (const id of stories) {
    await show(page, id);
    await page.waitForTimeout(100);
    out.push(...(await page.evaluate(() => {
      const said = new Set<string>();
      for (const el of document.querySelectorAll(".sb-show-main :is(button, input, a, p, h1, h2, h3, li, [role])")) {
        const { top, bottom, width, height } = el.getBoundingClientRect();
        // The page itself can be scrolled.
        if (el.closest("#storybook-root") || !el.checkVisibility() || width <= 1 || height <= 1 || (top >= 0 && bottom <= innerHeight)) continue;
        for (let on: Element | null = el; on; on = on.parentElement) {
          const { position, overflowY } = getComputedStyle(on);
          // What scrolls is itself in the window, or it is what is asked about next.
          if (/auto|scroll/.test(overflowY) && on !== el && on.scrollHeight > on.clientHeight) break;
          if (/fixed|absolute/.test(position)) {
            said.add(`"${(el.textContent || el.getAttribute("aria-label") || el.className).slice(0, 30)}" is out of reach`);
            break;
          }
        }
      }
      return [...said];
    })).map((s) => `${id}: ${s}`));
  }
  expect(out).toEqual([]);
});
