import { Toggle } from "../src/toggle/Toggle";
import { ToggleGroup } from "../src/toggle-group/ToggleGroup";
import { Toolbar, ToolbarButton, ToolbarLine, ToolbarLink } from "../src/toolbar/Toolbar";

export default { title: "Organisms/Toolbar" };
export const Rest = () => (
  <Toolbar aria-label="Invoices">
    <ToggleGroup aria-label="Which ones" defaultValue={["all"]}>
      <ToolbarButton render={<Toggle />} value="all">All</ToolbarButton>
      <ToolbarButton render={<Toggle />} value="paid">Paid</ToolbarButton>
      <ToolbarButton render={<Toggle />} value="late">Late</ToolbarButton>
    </ToggleGroup>
    <ToolbarLine />
    <ToolbarButton>Export</ToolbarButton>
    <ToolbarButton disabled>Delete</ToolbarButton>
    <ToolbarLine />
    <ToolbarLink href="#help">Help</ToolbarLink>
  </Toolbar>
);
