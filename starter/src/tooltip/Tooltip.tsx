import { Tooltip as Base } from "@base-ui/react/tooltip";
import "./tooltip.css";

export type TooltipProps = Base.Root.Props & { text: string; side?: "top" | "right" | "bottom" | "left"; children: React.ReactElement };

/** What a control does, in a few words. Where there is no room at its `side`, it opens at another. */
export const Tooltip = ({ text, side, children, ...props }: TooltipProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={children} />
    <Base.Portal>
      <Base.Positioner className="tooltip-place" side={side} sideOffset={8}>
        <Base.Popup className="tooltip">
          <Base.Arrow className="tooltip-arrow"><svg width="12" height="6" viewBox="0 0 12 6" aria-hidden="true"><path d="M0 0h12L6 6z" fill="currentColor" /></svg></Base.Arrow>
          <span className="tooltip-text">{text}</span>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
