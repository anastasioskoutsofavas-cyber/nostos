import { Radio, RadioGroup } from "../src/radio/Radio";

export default { title: "Forms/Radio", parameters: { width: "17.5rem" } };
export const Off = () => <RadioGroup label="Delivery"><Radio value="post" label="By post" /></RadioGroup>;
export const On = () => <RadioGroup label="Delivery" defaultValue="post"><Radio value="post" label="By post" /></RadioGroup>;
export const OffDisabled = () => <RadioGroup label="Delivery"><Radio value="post" label="By post" disabled /></RadioGroup>;
export const OnDisabled = () => <RadioGroup label="Delivery" defaultValue="post"><Radio value="post" label="By post" disabled /></RadioGroup>;
export const Group = () => (
  <RadioGroup label="Delivery" defaultValue="post">
    <Radio value="post" label="By post" />
    <Radio value="courier" label="By courier" />
    <Radio value="shop" label="Collect from the shop" />
  </RadioGroup>
);
