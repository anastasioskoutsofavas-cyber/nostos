import { Field } from "../../starter/src/field/Field";
import { Input } from "../../starter/src/input/Input";

export const FieldExample = () => (
  <Field label="Name" help="As it should appear on the invoice.">
    <Input defaultValue="Harbour Ltd" />
  </Field>
);
