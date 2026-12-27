import { useEffect, useRef, useState } from "react";
import { Button } from "../../starter/src/button/Button";

const WORDS = { still: "Play the film", plays: "Pause the film", waits: "Play the film", over: "Play the film again" };
type Sources = Record<"film" | "last", { large: string; phone: string }>;

/** It begins once it is seen, unless the visitor's computer asks for less motion. The button stops it and starts it. */
export default function Film({ film, last }: Sources) {
  const video = useRef<HTMLVideoElement>(null), [state, become] = useState<keyof typeof WORDS>("still"), phone = "(max-width: 639px)";
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A computer that saves its power may refuse: the button still plays it.
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); video.current?.play().catch(() => {}); } }, { threshold: 0.6 });
    seen.observe(video.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <figure className="film">
      <div>
        <picture>
          <source media={phone} srcSet={last.phone} />
          <img src={last.large} width="1280" height="800" loading="lazy" alt="One line of code is another, a colour from black to purple, and beside it the page has the new colour" />
        </picture>
        <video ref={video} muted playsInline preload="none" data-begun={state === "still" ? undefined : ""} onPlaying={() => become("plays")} onPause={() => become((was) => (was === "over" ? was : "waits"))} onEnded={() => become("over")}
          aria-label="In Figma, the colour accent goes from black to purple, and every button follows. The plugin says that one change in words. In the code, one line is another, and the page has the new colour.">
          <source media={phone} src={film.phone} /><source src={film.large} />
        </video>
      </div>
      <figcaption><span>A colour changed in Figma, and its way home. No sound.</span><Button onClick={() => (state === "plays" ? video.current?.pause() : void video.current?.play().catch(() => {}))}>{WORDS[state]}</Button></figcaption>
    </figure>
  );
}
