import { Button } from "../../starter/src/button/Button";
import { Menu, MenuItem, MenuLine } from "../../starter/src/menu/Menu";

export const MenuExample = () => (
  <Menu trigger={<Button>Invoice</Button>}>
    <MenuItem keys="⌘D">Duplicate</MenuItem>
    <MenuItem keys="⌘P">Print</MenuItem>
    <MenuLine />
    <MenuItem keys="⌘⌫">Delete</MenuItem>
  </Menu>
);
