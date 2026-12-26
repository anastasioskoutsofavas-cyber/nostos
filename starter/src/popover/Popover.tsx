import { Popover as Base } from "@base-ui/react/popover";
import "./popover.css";

export type PopoverProps = Omit<Base.Root.Props, "children"> & Pick<Base.Positioner.Props, "side" | "align"> & { trigger: React.ReactElement; title: string; text?: string; children?: React.ReactNode };

/** A few things to set or to read, beside the button that opens them. Where there is no room at its `side`, it opens at another. */
export const Popover = ({ trigger, title, text, side, align, children, ...props }: PopoverProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={trigger} />
    <Base.Portal>
      <Base.Positioner className="popover-place" side={side} align={align} sideOffset={8}>
        <Base.Popup className="popover">
          <Base.Title className="popover-title">{title}</Base.Title>
          {text ? <Base.Description className="popover-text">{text}</Base.Description> : null}
          {children ? <div className="popover-content">{children}</div> : null}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
