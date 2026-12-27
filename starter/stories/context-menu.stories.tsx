import { fireEvent, within } from "storybook/test";
import { MenuItem, MenuLine } from "../src/menu/Menu";
import { ContextMenu } from "../src/context-menu/ContextMenu";

const render = () => (
  <ContextMenu
    items={<>
      <MenuItem keys="⌘C">Copy</MenuItem>
      <MenuItem keys="⌘D">Duplicate</MenuItem>
      <MenuLine />
      <MenuItem keys="⌘⌫">Delete</MenuItem>
    </>}
  >
    <div style={{ width: "17.5rem", padding: "var(--space-6)", borderRadius: "var(--radius-3)", background: "var(--paper-soft)" }}>Right-click this note</div>
  </ContextMenu>
);

export default { title: "Molecules/Context menu" };
export const Closed = { render };
export const Open = {
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const note = within(canvasElement).getByText("Right-click this note");
    const { left, top } = note.getBoundingClientRect();
    await fireEvent.contextMenu(note, { clientX: left + 120, clientY: top + 32 });
  },
};
