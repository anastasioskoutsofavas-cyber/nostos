import { useEffect, useState } from "react";
import { timeOf, type Look } from "./look.ts";

/** Whether what shows the times stands at the far side. It crosses over whenever a time or the curve is changed, and when it is asked to. */
export function useOver(look: Look) {
  const [over, go] = useState(false), is = [timeOf(look, "quick"), timeOf(look, "steady"), timeOf(look, "slow"), look.ease].join();
  useEffect(() => { const t = setTimeout(() => go((was) => !was), 120); return () => clearTimeout(t); }, [is]);
  return [over || undefined, () => go((was) => !was)] as const;
}
