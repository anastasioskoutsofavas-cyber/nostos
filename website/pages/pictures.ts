// Figma's pictures and the film, each under a name that changes when it does.
import type { Shown } from "../live/Stage.tsx";
import type { Part } from "../parts.ts";
import large from "../pictures/film/round-trip.mp4";
import phone from "../pictures/film/round-trip-phone.mp4";
import lastLarge from "../pictures/film/last.webp";
import lastPhone from "../pictures/film/last-phone.webp";

const all = import.meta.glob<string>("../pictures/figma/*.webp", { eager: true, query: "?url", import: "default" });
export const film = { film: { large, phone }, last: { large: lastLarge, phone: lastPhone } };
/** What the stage shows of a part. */
export const shownOf = (p: Part): Shown => ({ slug: p.slug, name: p.name, drawn: p.drawn.map((d) => ({ name: d.name, src: all[`../pictures/figma/${d.key}.webp`], width: d.picture.width, height: d.picture.height })) });
