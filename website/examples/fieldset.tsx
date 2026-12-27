import { Field } from "../../starter/src/field/Field";
import { Fieldset } from "../../starter/src/fieldset/Fieldset";
import { Input } from "../../starter/src/input/Input";

export const FieldsetExample = () => (
  <Fieldset legend="Where to send it">
    <Field label="Street"><Input placeholder="12 Quay Road" /></Field>
    <Field label="City"><Input placeholder="Lisbon" /></Field>
  </Fieldset>
);
