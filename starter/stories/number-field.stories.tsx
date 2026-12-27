import { Field } from "../src/field/Field";
import { NumberField } from "../src/number-field/NumberField";

export default { title: "Molecules/Number field", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="Guests"><NumberField defaultValue={2} min={1} /></Field>;
export const Invalid = () => <Field label="Guests" error="The table is for six."><NumberField defaultValue={8} min={1} /></Field>;
export const Disabled = () => <Field label="Guests" disabled><NumberField defaultValue={2} min={1} /></Field>;
