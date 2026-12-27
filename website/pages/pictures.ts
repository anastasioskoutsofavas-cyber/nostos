// Figma's pictures and the film, each under a name that changes when it does.
import type { Shown } from "../live/Stage.tsx";
import type { Part } from "../parts.ts";
import large from "../pictures/film/whole-circle.mp4";
import phone from "../pictures/film/whole-circle-phone.mp4";
import firstLarge from "../pictures/film/first.webp";
import firstPhone from "../pictures/film/first-phone.webp";

const all = import.meta.glob<string>("../pictures/figma/*.webp", { eager: true, query: "?url", import: "default" });
/** The film, its first picture, and in seconds: how long it is, and where each of its seven steps has begun. */
export const film = { film: { large, phone }, first: { large: firstLarge, phone: firstPhone }, lasts: 158.9, starts: [5.9, 17.4, 65, 79, 100.3, 115.3, 132.3] };
/** What the stage shows of a part. */
export const shownOf = (p: Part): Shown => ({ slug: p.slug, name: p.name, drawn: p.drawn.map((d) => ({ name: d.name, src: all[`../pictures/figma/${d.key}.webp`], width: d.picture.width, height: d.picture.height })) });
