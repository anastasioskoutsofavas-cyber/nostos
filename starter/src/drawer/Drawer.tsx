import { Drawer as Base } from "@base-ui/react/drawer";
import "../button/icon-button.css";
import "../dialog/dialog.css";
import { Cross } from "../icons";
import "./drawer.css";

export type DrawerProps = Omit<Base.Root.Props, "children" | "swipeDirection"> & { trigger?: React.ReactElement; title: string; closeLabel?: string; children: React.ReactNode };

/** A panel from the side, for anything that belongs to the page and needs more room than a popover. A swipe closes it too. */
export const Drawer = ({ trigger, title, closeLabel = "Close", children, ...props }: DrawerProps) => (
  <Base.Root swipeDirection="right" {...props}>
    {trigger ? <Base.Trigger render={trigger} /> : null}
    <Base.Portal>
      <Base.Backdrop className="dialog-veil" />
      <Base.Viewport className="drawer-place">
        <Base.Popup className="drawer">
          <Base.Content className="drawer-content">
            <div className="drawer-top">
              <Base.Title className="dialog-title">{title}</Base.Title>
              <Base.Close className="icon-button" aria-label={closeLabel}><Cross /></Base.Close>
            </div>
            {children}
          </Base.Content>
        </Base.Popup>
      </Base.Viewport>
    </Base.Portal>
  </Base.Root>
);
