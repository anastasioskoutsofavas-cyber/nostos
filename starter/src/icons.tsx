const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const Tick = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="m3.5 8.5 3 3 6-7" /></svg>
);
export const Dash = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="M4 8h8" /></svg>
);
export const Down = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /></svg>
);
export const Right = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="M6.5 4.5 10 8l-3.5 3.5" /></svg>
);
export const Plus = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="M8 4v8M4 8h8" /></svg>
);
export const Search = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><circle cx="7" cy="7" r="4.25" /><path d="m10.25 10.25 3.25 3.25" /></svg>
);
export const Eye = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="M1.5 8S3.75 3.5 8 3.5 14.5 8 14.5 8 12.25 12.5 8 12.5 1.5 8 1.5 8Z" /><circle cx="8" cy="8" r="1.75" /></svg>
);
export const EyeOff = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="M1.5 8S3.75 3.5 8 3.5 14.5 8 14.5 8 12.25 12.5 8 12.5 1.5 8 1.5 8Z" /><circle cx="8" cy="8" r="1.75" /><path d="m3 13 10-10" /></svg>
);
export const Cross = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...line} {...props}><path d="m4.5 4.5 7 7m0-7-7 7" /></svg>
);
