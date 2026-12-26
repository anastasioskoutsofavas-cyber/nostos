import { PreviewCard as Base } from "@base-ui/react/preview-card";
import "../popover/popover.css";
import "./preview-card.css";

export type PreviewCardProps = Omit<Base.Root.Props, "children"> & Pick<Base.Positioner.Props, "side" | "align"> & { link: React.ReactElement; title: string; text: string; children?: React.ReactNode };

/** Shows where a link goes, before anyone follows it. `children` is a picture, if there is one. Who can't see it isn't told, so say nothing here that the page behind the link doesn't. */
export const PreviewCard = ({ link, title, text, side, align, children, ...props }: PreviewCardProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={link} />
    <Base.Portal>
      <Base.Positioner className="popover-place" side={side} align={align} sideOffset={8}>
        <Base.Popup className="popover preview-card">
          {children ? <div className="preview-card-picture">{children}</div> : null}
          <div className="preview-card-words">
            <div className="popover-title">{title}</div>
            <div className="popover-text">{text}</div>
          </div>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
