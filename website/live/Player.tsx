import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { Button } from "../../starter/src/button/Button";

export type Play = (from?: number) => void;
type Props = Record<"film" | "first", { large: string; phone: string }> & {
  /** In seconds. */
  lasts: number;
  steps: { name: string; at: number }[];
  says: string;
  /** Plays the film from outside, from the second that is given. */
  play: RefObject<Play | null>;
};
/** Safari on a phone fills the screen with a film only, and by a name of its own. */
type OnPhone = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const Sign = () => <svg viewBox="0 0 10 12" width="10" height="12" aria-hidden="true"><path d="M1 1.2v9.6L9 6z" fill="currentColor" /></svg>;
const Icon = ({ d, filled }: { d: string; filled?: boolean }) => <svg viewBox="0 0 16 16" width="16" height="16" fill={filled ? "currentColor" : "none"} stroke={filled ? "none" : "currentColor"} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** A film and what plays it, which stands under the picture: a browser's own controls would lie over the words in it. */
export function Player({ film, first, lasts, steps, says, play }: Props) {
  const box = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), toggle = useRef<HTMLButtonElement>(null);
  const [own, takeOver] = useState(false), [begun, begin] = useState(false), [is, become] = useState<"still" | "plays" | "over">("still"), [now, move] = useState(0), [full, fill] = useState(false);
  const phone = "(max-width: 639px)", step = steps.findLastIndex((s) => now >= s.at), share = (at: number) => ({ "--at": Math.min(1, at / lasts) }) as CSSProperties;
  useEffect(() => {
    takeOver(true);
    const changed = () => fill(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  const start: Play = (from) => {
    const v = video.current!;
    begin(true);
    if (from !== undefined) { v.currentTime = from; move(from); }
    v.play().catch(() => {});
  };
  useImperativeHandle(play, () => (from) => {
    start(from);
    // The button that was pressed may be gone, or far from here.
    toggle.current!.focus({ preventScroll: true });
    box.current!.scrollIntoView({ block: "nearest" });
  });
  const turn = () => (is === "plays" ? video.current!.pause() : start());
  const go = (to: number) => {
    const at = Math.max(0, Math.min(lasts - 0.1, to));
    if (!begun) return start(at);
    video.current!.currentTime = at;
    move(at);
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (by) { e.preventDefault(); go(video.current!.currentTime + by); }
  };
  const large = () => {
    if (full) return void document.exitFullscreen();
    if (document.fullscreenEnabled) return void box.current!.requestFullscreen().catch(() => {});
    begin(true);
    (video.current as OnPhone).webkitEnterFullscreen?.();
  };
  return (
    <div className="player" ref={box} data-begun={begun || undefined}>
      <div className="screen">
        <picture>
          <source media={phone} srcSet={first.phone} />
          <img src={first.large} width="1920" height="1080" loading="lazy" alt="The same parts in the browser and in Figma, side by side" />
        </picture>
        <video ref={video} controls={!own} muted playsInline preload="none" aria-label={says} onClick={() => own && turn()} onPlaying={() => become("plays")} onPause={() => become("still")} onEnded={() => become("over")} onTimeUpdate={(e) => move(e.currentTarget.currentTime)}>
          <source media={phone} src={film.phone} /><source src={film.large} />
        </video>
        {!begun && <Button kind="primary" onClick={() => play.current!()}><Sign />Watch the whole circle, {clock(lasts)}</Button>}
      </div>
      <div className="player-bar">
        <Button ref={toggle} kind="quiet" aria-label={is === "plays" ? "Pause the film" : is === "over" ? "Play the film again" : "Play the film"} onClick={turn}><Icon filled d={is === "plays" ? "M4 3h3v10H4zM9 3h3v10H9z" : "M4 2.5v11L13 8z"} /></Button>
        <div className="player-line" style={share(now)}>
          <input type="range" min="0" max={lasts} step="0.1" value={now} aria-label="Where the film is" aria-valuetext={`${clock(now)} of ${clock(lasts)}${step < 0 ? "" : `, step ${step + 1}, ${steps[step].name}`}`} onChange={(e) => go(e.currentTarget.valueAsNumber)} onKeyDown={keys} />
          {steps.map((s) => <i key={s.at} style={share(s.at)} />)}
        </div>
        <span aria-hidden="true">{clock(now)} / {clock(lasts)}</span>
        <Button kind="quiet" aria-label={full ? "Leave the full screen" : "Fill the screen"} onClick={large}><Icon d={full ? "M6 2.5V6H2.5M10 2.5V6h3.5M6 13.5V10H2.5M10 13.5V10h3.5" : "M2.5 6V2.5H6M10 2.5h3.5V6M2.5 10v3.5H6M10 13.5h3.5V10"} /></Button>
      </div>
    </div>
  );
}
