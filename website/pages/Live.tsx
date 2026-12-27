import { createContext, createElement, use, type ComponentType } from "react";
import { renderToString } from "react-dom/server";
import { On } from "../live/On.ts";
import type { Name, PropsOf } from "../live/pieces.ts";

type Drawer = { pieces: Record<Name, ComponentType<never>>; count: number };
/** The pieces, loaded for this drawing, and how many the page has so far: each gets a name of its own, so that no id is there twice. */
export const Drawing = createContext<Drawer | null>(null);

/** A piece that comes to life in the browser. It is drawn here as it will be there, on its own, and says what it is. */
export function Live<N extends Name>({ piece, ...props }: { piece: N } & PropsOf<N>) {
  const drawing = use(Drawing)!, id = `${piece.toLowerCase()}${++drawing.count}-`, all = Object.keys(props).length ? JSON.stringify(props) : undefined;
  const html = renderToString(createElement(On, { children: createElement(drawing.pieces[piece] as ComponentType<object>, props) }), { identifierPrefix: id });
  return <div data-live={piece} data-id={id} data-props={all} dangerouslySetInnerHTML={{ __html: html }} />;
}
