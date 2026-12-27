import { Input } from "../src/input/Input";
import { Field } from "../src/field/Field";

const help = "As it should appear on the invoice.";

export default { title: "Molecules/Field", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="Name" help={help}><Input placeholder="Ada Lovelace" /></Field>;
export const Invalid = () => <Field label="Name" help={help} error="Please enter a name."><Input placeholder="Ada Lovelace" /></Field>;
export const Disabled = () => <Field label="Name" help={help} disabled><Input placeholder="Ada Lovelace" /></Field>;
