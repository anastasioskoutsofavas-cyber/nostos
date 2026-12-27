import { ToggleGroup } from "../../starter/src/toggle-group/ToggleGroup";
import { Toggle } from "../../starter/src/toggle/Toggle";
import { Toolbar, ToolbarButton, ToolbarLine, ToolbarLink } from "../../starter/src/toolbar/Toolbar";

export const ToolbarExample = () => (
  <Toolbar aria-label="Invoices">
    <ToggleGroup aria-label="Which ones" defaultValue={["all"]}>
      <ToolbarButton render={<Toggle />} value="all">All</ToolbarButton>
      <ToolbarButton render={<Toggle />} value="late">Late</ToolbarButton>
    </ToggleGroup>
    <ToolbarLine />
    <ToolbarButton>Export</ToolbarButton>
    <ToolbarLink href="#help">Help</ToolbarLink>
  </Toolbar>
);
