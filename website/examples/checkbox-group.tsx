import { Checkbox, CheckboxGroup } from "../../starter/src/checkbox/Checkbox";

export const CheckboxGroupExample = () => (
  <CheckboxGroup label="Tell me about" allValues={["tides", "winds"]} defaultValue={["tides"]}>
    <Checkbox parent label="Everything" />
    <Checkbox value="tides" label="Tides" />
    <Checkbox value="winds" label="Winds" />
  </CheckboxGroup>
);
