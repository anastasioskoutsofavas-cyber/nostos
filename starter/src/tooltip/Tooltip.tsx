import { Tooltip as Base } from "@base-ui/react/tooltip";
import "./tooltip.css";

export type TooltipProps = Base.Root.Props & { text: string; children: React.ReactElement };

export const Tooltip = ({ text, children, ...props }: TooltipProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={children} />
    <Base.Portal>
      <Base.Positioner className="tooltip-place" sideOffset={8}>
        <Base.Popup className="tooltip">
          <Base.Arrow className="tooltip-arrow"><svg width="12" height="6" viewBox="0 0 12 6" aria-hidden="true"><path d="M0 0h12L6 6z" fill="currentColor" /></svg></Base.Arrow>
          <span className="tooltip-text">{text}</span>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
