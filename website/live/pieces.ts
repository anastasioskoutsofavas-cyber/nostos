// What comes to life on a page. Each has its own file of script, asked for when it comes near.
import type { ComponentType } from "react";

/** `ready` loads what a piece needs before it can be drawn as the server drew it. */
type Piece = { default: ComponentType<never>; ready?: (props: never) => Promise<unknown> };
export const pieces = {
  Theme: () => import("./Theme.tsx"),
  System: () => import("./System.tsx"),
  Stage: () => import("./Stage.tsx"),
  State: () => import("./State.tsx"),
  Command: () => import("./Command.tsx"),
  Film: () => import("./Film.tsx"),
  Make: () => import("./Make.tsx"),
} satisfies Record<string, () => Promise<Piece>>;

export type Name = keyof typeof pieces;
export type PropsOf<N extends Name> = Awaited<ReturnType<(typeof pieces)[N]>>["default"] extends ComponentType<infer P> ? P : never;
export const load = pieces as Record<Name, () => Promise<Piece>>;
