import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";
import { Fieldset } from "../src/fieldset/Fieldset";

export default { title: "Organisms/Fieldset", parameters: { width: "17.5rem" } };
export const Rest = () => (
  <Fieldset legend="Where the invoice goes">
    <Field label="Company" help="Its full name, as registered."><Input placeholder="Harbour Ltd" /></Field>
    <Field label="Email" help="Someone who pays invoices."><Input type="email" placeholder="accounts@harbour.example" /></Field>
  </Fieldset>
);
