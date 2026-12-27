import { Button } from "../../starter/src/button/Button";
import { Field } from "../../starter/src/field/Field";
import { NumberField } from "../../starter/src/number-field/NumberField";
import { Popover } from "../../starter/src/popover/Popover";

export const PopoverExample = () => (
  <Popover trigger={<Button>Size</Button>} title="Size of the picture" text="In millimetres, as it prints.">
    <Field label="Width"><NumberField defaultValue={148} min={1} /></Field>
  </Popover>
);
