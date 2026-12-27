import { useEffect, type RefObject } from "react";

/** What is larger than its room can be scrolled by keyboard too, and says what it is. What fits is no stop. */
export function watchReach(box: HTMLElement, name: string) {
  let frame = 0;
  const look = () => {
    frame = 0;
    const more = box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1;
    for (const [k, v] of [["tabindex", "0"], ["role", "region"], ["aria-label", name]]) if (more) box.setAttribute(k, v); else box.removeAttribute(k);
  };
  const seen = new ResizeObserver(() => { frame ||= requestAnimationFrame(look); });
  look();
  [box, ...box.children].forEach((el) => seen.observe(el));
  return () => { seen.disconnect(); cancelAnimationFrame(frame); };
}
export const useReach = (box: RefObject<HTMLElement | null>, name: string) => useEffect(() => watchReach(box.current!, name), [box, name]);
