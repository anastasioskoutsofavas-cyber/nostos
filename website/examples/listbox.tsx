import { Listbox } from "../../starter/src/listbox/Listbox";

export const ListboxExample = () => (
  <Listbox
    label="When to sail"
    defaultValue="high"
    options={[
      { value: "low", label: "Low tide" },
      { value: "high", label: "High tide" },
      { value: "slack", label: "Slack water" },
    ]}
  />
);
