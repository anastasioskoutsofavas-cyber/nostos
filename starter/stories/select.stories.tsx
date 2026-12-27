import { screen, userEvent } from "storybook/test";
import { Field } from "../src/field/Field";
import type { Option } from "../src/options/option";
import { Select } from "../src/select/Select";

const options: Option[] = [{ value: "gr", label: "Greece" }, { value: "pt", label: "Portugal" }, { value: "is", label: "Iceland" }, { value: "no", label: "Norway", disabled: true }];

export default { title: "Molecules/Select", parameters: { width: "17.5rem" } };
export const Rest = () => <Select label="Country" options={options} />;
export const Chosen = () => <Select label="Country" options={options} defaultValue="pt" />;
export const Invalid = () => <Field error="We don’t deliver there yet."><Select label="Country" options={options} defaultValue="pt" /></Field>;
export const Disabled = () => <Select label="Country" options={options} defaultValue="pt" disabled />;
export const Open = () => <Select label="Country" options={options} defaultValue="pt" defaultOpen modal={false} />;
const pointAtIceland = async () => userEvent.hover(await screen.findByRole("option", { name: "Iceland" }));
/** Open, with the pointer on another than the chosen one. */
export const Elsewhere = { render: Open, play: pointAtIceland };
/** Open, and what was chosen once can't be any more. */
export const Gone = { render: () => <Select label="Country" options={options} defaultValue="no" defaultOpen modal={false} />, play: pointAtIceland };
