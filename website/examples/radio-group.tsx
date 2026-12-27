import { Radio, RadioGroup } from "../../starter/src/radio/Radio";

export const RadioGroupExample = () => (
  <RadioGroup label="How it goes out" defaultValue="email">
    <Radio value="email" label="By email" />
    <Radio value="post" label="By post" />
  </RadioGroup>
);
