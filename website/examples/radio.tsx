import { Radio, RadioGroup } from "../../starter/src/radio/Radio";

export const RadioExample = () => (
  <RadioGroup label="Paper" defaultValue="a4">
    <Radio value="a4" label="A4" />
    <Radio value="letter" label="US Letter" />
  </RadioGroup>
);
