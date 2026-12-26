import { ContextMenu as Base } from "@base-ui/react/context-menu";
import { MenuWindow } from "../menu/Menu";

export type ContextMenuProps = Omit<Base.Root.Props, "children"> & { items: React.ReactNode; children: React.ReactElement };

/** The menu of the thing it is put round: a right click opens it, or a long press. Whatever it does has to be somewhere else too. */
export const ContextMenu = ({ items, children, ...props }: ContextMenuProps) => (
  <Base.Root {...props}>
    <Base.Trigger render={children} />
    <MenuWindow sideOffset={0}>{items}</MenuWindow>
  </Base.Root>
);
