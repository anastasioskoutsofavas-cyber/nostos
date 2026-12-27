import { Field } from "../src/field/Field";
import { Autocomplete } from "../src/autocomplete/Autocomplete";

const items = ["harbour", "harbour master", "hull", "tide", "tide table"];

export default { title: "Molecules/Autocomplete", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="Search"><Autocomplete items={items} placeholder="Tide table" /></Field>;
export const Invalid = () => <Field label="Search" error="Please use two letters or more."><Autocomplete items={items} placeholder="Tide table" /></Field>;
export const Disabled = () => <Field label="Search" disabled><Autocomplete items={items} placeholder="Tide table" /></Field>;
export const Open = () => <Field label="Search"><Autocomplete items={items} defaultValue="h" defaultOpen /></Field>;
