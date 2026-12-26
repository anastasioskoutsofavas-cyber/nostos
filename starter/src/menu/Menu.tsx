import { Menu as Base } from "@base-ui/react/menu";
import { classes } from "../classes";
import "../separator/separator.css";
import "./menu.css";

export type MenuProps = Base.Root.Props & { trigger: React.ReactElement; children: React.ReactNode };

export const Menu = ({ trigger, children, ...props }: MenuProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={trigger} />
    <MenuWindow>{children}</MenuWindow>
  </Base.Root>
);

/** The list itself, which a context menu and a menubar open too. */
export const MenuWindow = ({ sideOffset = 4, children }: Pick<Base.Positioner.Props, "sideOffset" | "children">) => (
  <Base.Portal>
    <Base.Positioner className="menu-place" sideOffset={sideOffset} align="start">
      <Base.Popup className="menu">{children}</Base.Popup>
    </Base.Positioner>
  </Base.Portal>
);

export const MenuItem = ({ keys, children, ...props }: Base.Item.Props & { keys?: string }) => (
  <Base.Item {...props} className={classes("menu-item", props.className)}>
    <span className="menu-item-label">{children}</span>
    {keys ? <kbd className="menu-item-keys">{keys}</kbd> : null}
  </Base.Item>
);

export const MenuLine = () => <Base.Separator className="menu-line"><i className="separator" /></Base.Separator>;
