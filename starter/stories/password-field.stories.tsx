import { Field } from "../src/field/Field";
import { PasswordField } from "../src/password-field/PasswordField";

export default { title: "Molecules/Password field", parameters: { width: "17.5rem" } };
export const Hidden = () => <Field label="Password"><PasswordField defaultValue="tall ship" /></Field>;
export const HiddenInvalid = () => <Field label="Password" error="That isn’t the right one."><PasswordField defaultValue="tall ship" /></Field>;
export const HiddenDisabled = () => <Field label="Password" disabled><PasswordField defaultValue="tall ship" /></Field>;
export const Shown = () => <Field label="Password"><PasswordField defaultValue="tall ship" defaultRevealed /></Field>;
export const ShownInvalid = () => <Field label="Password" error="That isn’t the right one."><PasswordField defaultValue="tall ship" defaultRevealed /></Field>;
export const ShownDisabled = () => <Field label="Password" disabled><PasswordField defaultValue="tall ship" defaultRevealed /></Field>;
