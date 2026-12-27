import { useEffect, type ReactNode } from "react";

/** Round every piece, on the server as in the browser: it says when the piece can be used. */
export function On({ done, children }: { done?: () => void; children: ReactNode }) {
  useEffect(() => done?.(), [done]);
  return children;
}
