import { MenuItem, MenuLine } from "../src/menu/Menu";
import { Menubar, MenubarItem } from "../src/menubar/Menubar";

const Bar = ({ open = false }) => (
  <Menubar modal={false}>
    <MenubarItem label="File" defaultOpen={open}>
      <MenuItem keys="⌘N">New</MenuItem>
      <MenuItem keys="⌘O">Open</MenuItem>
      <MenuLine />
      <MenuItem keys="⌘P">Print</MenuItem>
    </MenubarItem>
    <MenubarItem label="Edit">
      <MenuItem keys="⌘Z">Undo</MenuItem>
      <MenuItem keys="⌘C">Copy</MenuItem>
      <MenuItem keys="⌘V">Paste</MenuItem>
    </MenubarItem>
    <MenubarItem label="View" disabled><MenuItem>Full screen</MenuItem></MenubarItem>
  </Menubar>
);

export default { title: "Molecules/Menubar" };
export const Rest = () => <Bar />;
export const Open = () => <Bar open />;
