import { MenuItem } from "../../starter/src/menu/Menu";
import { Menubar, MenubarItem } from "../../starter/src/menubar/Menubar";

export const MenubarExample = () => (
  <Menubar modal={false}>
    <MenubarItem label="File">
      <MenuItem keys="⌘N">New</MenuItem>
      <MenuItem keys="⌘P">Print</MenuItem>
    </MenubarItem>
    <MenubarItem label="Edit">
      <MenuItem keys="⌘Z">Undo</MenuItem>
      <MenuItem keys="⌘C">Copy</MenuItem>
    </MenubarItem>
    <MenubarItem label="View">
      <MenuItem>Full screen</MenuItem>
    </MenubarItem>
  </Menubar>
);
