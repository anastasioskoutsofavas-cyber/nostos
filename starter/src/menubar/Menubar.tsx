import { Menu } from "@base-ui/react/menu";
import { Menubar as Base } from "@base-ui/react/menubar";
import { classes } from "../classes";
import { MenuWindow } from "../menu/Menu";
import "./menubar.css";

export type MenubarProps = Base.Props;

/** The menus of a whole tool, side by side. */
export const Menubar = (props: MenubarProps) => <Base {...props} className={classes("menubar", props.className)} />;

export type MenubarItemProps = Omit<Menu.Root.Props, "children"> & { label: string; children: React.ReactNode };

/** One of them: its name, and the menu that opens. */
export const MenubarItem = ({ label, children, ...props }: MenubarItemProps) => (
  <Menu.Root {...props}>
    <Menu.Trigger className="menubar-item">{label}</Menu.Trigger>
    <MenuWindow>{children}</MenuWindow>
  </Menu.Root>
);
