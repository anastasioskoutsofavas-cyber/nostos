import { Separator } from "../src/separator/Separator";

export default { title: "Showing/Separator", parameters: { width: "17.5rem" } };
export const Horizontal = () => (
  <div style={{ display: "grid", gap: "var(--space-3)" }}>
    <span>Three invoices to send</span>
    <Separator />
    <span>Two to look at first</span>
  </div>
);
export const Vertical = () => (
  <div style={{ display: "flex", gap: "var(--space-3)" }}>
    <span>Drafts</span>
    <Separator orientation="vertical" />
    <span>Sent</span>
    <Separator orientation="vertical" />
    <span>Paid</span>
  </div>
);
