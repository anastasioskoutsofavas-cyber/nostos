import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";

export default { title: "Forms/Input", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="Name"><Input placeholder="Ada Lovelace" /></Field>;
export const Invalid = () => <Field label="Name" error="Please enter a name."><Input placeholder="Ada Lovelace" /></Field>;
export const Disabled = () => <Field label="Name" disabled><Input placeholder="Ada Lovelace" /></Field>;
