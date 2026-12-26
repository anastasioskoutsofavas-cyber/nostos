import { Menu as Base } from "@base-ui/react/menu";
import { classes } from "../classes";
import "../separator/separator.css";
import "./menu.css";

export type MenuProps = Base.Root.Props & Pick<MenuWindowProps, "side" | "align"> & { trigger: React.ReactElement; children: React.ReactNode };

/** What can be done, under the button that opens it, or at another `side`. */
export const Menu = ({ trigger, side, align, children, ...props }: MenuProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={trigger} />
    <MenuWindow side={side} align={align}>{children}</MenuWindow>
  </Base.Root>
);

export type MenuWindowProps = Pick<Base.Positioner.Props, "side" | "align" | "sideOffset" | "children">;

/** The list itself, which a context menu and a menubar open too. */
export const MenuWindow = ({ side, align = "start", sideOffset = 4, children }: MenuWindowProps) => (
  <Base.Portal>
    <Base.Positioner className="menu-place" side={side} align={align} sideOffset={sideOffset}>
      <Base.Popup className="menu">{children}</Base.Popup>
    </Base.Positioner>
  </Base.Portal>
);

export type MenuItemProps = Base.Item.Props & { keys?: string };

export const MenuItem = ({ keys, children, ...props }: MenuItemProps) => (
  <Base.Item {...props} className={classes("menu-item", props.className)}>
    <span className="menu-item-label">{children}</span>
    {keys ? <kbd className="menu-item-keys">{keys}</kbd> : null}
  </Base.Item>
);

export const MenuLine = () => <Base.Separator className="menu-line"><i className="separator" /></Base.Separator>;
