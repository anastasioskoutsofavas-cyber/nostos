import type { Option } from "../src/options/option";
import { Listbox } from "../src/listbox/Listbox";

const options: Option[] = [{ value: "low", label: "Low tide" }, { value: "high", label: "High tide" }, { value: "slack", label: "Slack water" }, { value: "spring", label: "Spring tide", disabled: true }];

export default { title: "Molecules/Listbox", parameters: { width: "17.5rem" } };
export const Rest = () => <Listbox label="When to sail" options={options} defaultValue="high" />;
export const Disabled = () => <Listbox label="When to sail" options={options} defaultValue="high" disabled />;
