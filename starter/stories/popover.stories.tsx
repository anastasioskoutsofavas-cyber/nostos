import { Button } from "../src/button/Button";
import { Field } from "../src/field/Field";
import { NumberField } from "../src/number-field/NumberField";
import { asByPointer } from "./by-pointer";
import { Popover } from "../src/popover/Popover";

export default { title: "Over the page/Popover" };
export const Open = {
  render: () => (
    <Popover trigger={<Button>Size</Button>} title="Size of the picture" text="In millimetres, as it prints." defaultOpen>
      <Field label="Width" help="The height goes with it."><NumberField defaultValue={148} min={1} /></Field>
    </Popover>
  ),
  play: asByPointer(".popover"),
};
export const Beside = {
  render: () => <Popover trigger={<Button>Size</Button>} title="Size of the picture" text="In millimetres, as it prints." side="right" align="start" defaultOpen />,
  play: asByPointer(".popover"),
};
