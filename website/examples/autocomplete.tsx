import { Autocomplete } from "../../starter/src/autocomplete/Autocomplete";
import { Field } from "../../starter/src/field/Field";

export const AutocompleteExample = () => (
  <Field label="Search">
    <Autocomplete items={["Harbour Ltd", "Harbour master", "Tide tables"]} placeholder="Harbour" />
  </Field>
);
