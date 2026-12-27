import { ToggleGroup } from "../../starter/src/toggle-group/ToggleGroup";
import { Toggle } from "../../starter/src/toggle/Toggle";

export const ToggleGroupExample = () => (
  <ToggleGroup aria-label="Which ones" defaultValue={["all"]}>
    <Toggle value="all">All</Toggle>
    <Toggle value="paid">Paid</Toggle>
    <Toggle value="late">Late</Toggle>
  </ToggleGroup>
);
