import { PreviewCard, type PreviewCardProps } from "../src/preview-card/PreviewCard";

/** High and low water, as a line. */
const Tide = () => (
  <svg width="246" height="96" viewBox="0 0 246 96" fill="none" stroke="var(--ink-soft)" strokeWidth="1.5" aria-hidden="true">
    <path d="M0 48C20.5 12 41 12 61.5 48S102.5 84 123 48 164 12 184.5 48 225.5 84 246 48" />
  </svg>
);
const Tides = (props: Partial<PreviewCardProps>) => (
  <div>The <PreviewCard link={<a href="#tide-tables">tide tables</a>} title="Tide tables" text="High and low water for forty harbours, every day of the year." {...props}><Tide /></PreviewCard> are made each spring.</div>
);

export default { title: "Over the page/Preview card" };
export const Open = () => <Tides defaultOpen />;
export const Above = () => <Tides side="top" align="start" defaultOpen />;
export const Closed = () => <Tides />;
