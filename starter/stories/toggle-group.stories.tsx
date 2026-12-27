import { Toggle } from "../src/toggle/Toggle";
import { ToggleGroup } from "../src/toggle-group/ToggleGroup";

const Views = ({ disabled }: { disabled?: boolean }) => (
  <ToggleGroup aria-label="How much to show" defaultValue={["week"]} disabled={disabled}>
    <Toggle value="day">Day</Toggle>
    <Toggle value="week">Week</Toggle>
    <Toggle value="month">Month</Toggle>
  </ToggleGroup>
);

export default { title: "Molecules/Toggle group" };
export const Rest = () => <Views />;
export const Disabled = () => <Views disabled />;
