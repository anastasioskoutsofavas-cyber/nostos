import { Field } from "../../starter/src/field/Field";
import { NumberField } from "../../starter/src/number-field/NumberField";

export const NumberFieldExample = () => (
  <Field label="Guests">
    <NumberField defaultValue={2} min={1} />
  </Field>
);
