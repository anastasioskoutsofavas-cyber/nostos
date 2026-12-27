import { ContextMenu } from "../../starter/src/context-menu/ContextMenu";
import { MenuItem } from "../../starter/src/menu/Menu";

export const ContextMenuExample = () => (
  <ContextMenu items={<><MenuItem keys="⌘C">Copy</MenuItem><MenuItem keys="⌘D">Duplicate</MenuItem></>}>
    <div className="note">Right-click this note</div>
  </ContextMenu>
);
