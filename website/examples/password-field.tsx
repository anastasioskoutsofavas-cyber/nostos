import { Field } from "../../starter/src/field/Field";
import { PasswordField } from "../../starter/src/password-field/PasswordField";

export const PasswordFieldExample = () => (
  <Field label="Password">
    <PasswordField defaultValue="tall ship" />
  </Field>
);
