import { Button } from "../src/button/Button";
import { Menu, MenuItem, MenuLine } from "../src/menu/Menu";

export default { title: "Molecules/Menu" };
export const Open = () => (
  <Menu trigger={<Button>File</Button>} defaultOpen modal={false}>
    <MenuItem keys="⌘N">New</MenuItem>
    <MenuItem keys="⌘D">Duplicate</MenuItem>
    <MenuLine />
    <MenuItem keys="⌘⌫" disabled>Delete</MenuItem>
  </Menu>
);
export const Above = () => (
  <Menu trigger={<Button>File</Button>} side="top" align="end" defaultOpen modal={false}>
    <MenuItem>New</MenuItem>
    <MenuItem>Duplicate</MenuItem>
  </Menu>
);
