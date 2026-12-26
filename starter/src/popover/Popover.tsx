import { Popover as Base } from "@base-ui/react/popover";
import "./popover.css";

export type PopoverProps = Omit<Base.Root.Props, "children"> & { trigger: React.ReactElement; title: string; text?: string; children?: React.ReactNode };

/** A few things to set or to read, beside the button that opens them. */
export const Popover = ({ trigger, title, text, children, ...props }: PopoverProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={trigger} />
    <Base.Portal>
      <Base.Positioner className="popover-place" sideOffset={8}>
        <Base.Popup className="popover">
          <Base.Title className="popover-title">{title}</Base.Title>
          {text ? <Base.Description className="popover-text">{text}</Base.Description> : null}
          {children ? <div className="popover-content">{children}</div> : null}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
