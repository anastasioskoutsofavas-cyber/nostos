import { Combobox } from "../../starter/src/combobox/Combobox";
import { Field } from "../../starter/src/field/Field";

export const ComboboxExample = () => (
  <Field label="City">
    <Combobox
      options={[
        { value: "ath", label: "Athens" },
        { value: "lis", label: "Lisbon" },
        { value: "rey", label: "Reykjavík" },
      ]}
    />
  </Field>
);
