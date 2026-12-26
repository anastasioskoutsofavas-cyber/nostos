// For the examples of what opens over the page.
import { expect, waitFor } from "storybook/test";

/** Shows it as a pointer opens it: something in it has the focus either way, and only the keyboard's shows a ring. */
export const asByPointer = (opened: string) => async () => {
  await waitFor(() => expect(document.activeElement?.closest(opened)).toBeTruthy());
  (document.activeElement as HTMLElement).blur();
};
