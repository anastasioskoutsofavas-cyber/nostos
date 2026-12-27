import { createElement, type ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { On } from "./On.ts";

export function hydrate(el: HTMLElement, piece: ComponentType<never>, props: never, done: () => void) {
  hydrateRoot(el, createElement(On, { done, children: createElement(piece, props) }), {
    identifierPrefix: el.dataset.id,
    // The server drew something else: said aloud, so that a test hears it.
    onRecoverableError: (error) => console.error(`${el.dataset.live} isn't as it was drawn: ${error instanceof Error ? `${error.message} ${error.cause ? String(error.cause) : ""}` : String(error)}`),
  });
}
