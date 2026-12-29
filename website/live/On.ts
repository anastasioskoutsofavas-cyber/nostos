import { useEffect, useReducer, type ReactNode } from "react";

/**
 * Round every piece, on the server as in the browser: it says when the piece is there, and then when it is ready. A part
 * of Base UI still sets itself up once it is there, so what it is told in that moment is lost: a dialog's button doesn't
 * know its dialog yet. It is ready once what it set has been drawn too.
 */
export function On({ there, ready, children }: { there?: () => void; ready?: () => void; children: ReactNode }) {
  const [drawnAgain, draw] = useReducer(() => true, false);
  useEffect(() => { there?.(); draw(); }, [there]);
  useEffect(() => { if (drawnAgain) ready?.(); }, [drawnAgain, ready]);
  return children;
}
