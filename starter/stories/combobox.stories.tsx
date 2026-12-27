import { Field } from "../src/field/Field";
import type { Option } from "../src/options/option";
import { Combobox } from "../src/combobox/Combobox";

const cities: Option[] = [{ value: "ath", label: "Athens" }, { value: "lis", label: "Lisbon" }, { value: "lju", label: "Ljubljana" }, { value: "rey", label: "Reykjavík" }];

export default { title: "Molecules/Combobox", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="City"><Combobox options={cities} /></Field>;
export const Chosen = () => <Field label="City"><Combobox options={cities} defaultValue={cities[1]} /></Field>;
export const Invalid = () => <Field label="City" error="There is no ferry from there."><Combobox options={cities} defaultValue={cities[1]} /></Field>;
export const Disabled = () => <Field label="City" disabled><Combobox options={cities} defaultValue={cities[1]} /></Field>;
export const Open = () => <Field label="City"><Combobox options={cities} defaultInputValue="l" defaultOpen /></Field>;
export const NothingFound = () => <Field label="City"><Combobox options={cities} defaultInputValue="x" defaultOpen /></Field>;
