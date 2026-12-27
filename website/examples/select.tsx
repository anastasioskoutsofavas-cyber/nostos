import { Select } from "../../starter/src/select/Select";

export const SelectExample = () => (
  <Select
    label="Country"
    defaultValue="pt"
    options={[
      { value: "gr", label: "Greece" },
      { value: "pt", label: "Portugal" },
      { value: "is", label: "Iceland" },
    ]}
  />
);
