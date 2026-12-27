import { ScrollArea } from "../src/scroll-area/ScrollArea";

export default { title: "Organisms/Scroll area", parameters: { width: "17.5rem" } };
export const Rest = () => (
  <ScrollArea style={{ height: "8rem" }}>
    <div style={{ display: "grid", gap: "var(--space-3)" }}>
      <span>Send an invoice when the work is done, or on the day you both agreed on.</span>
      <span>Give people thirty days to pay it.</span>
      <span>When one is late, ask first what happened. Most of them were only forgotten.</span>
      <span>Keep a copy of each, also of the ones you took back.</span>
    </div>
  </ScrollArea>
);
