import { Field } from "../src/field/Field";
import { OtpField } from "../src/otp-field/OtpField";

const help = "We sent it to your phone.";

export default { title: "Molecules/OTP field", parameters: { width: "17.5rem" } };
export const Rest = () => <Field label="Code" help={help}><OtpField length={6} defaultValue="420917" /></Field>;
export const Empty = () => <Field label="Code" help={help}><OtpField length={6} /></Field>;
export const Invalid = () => <Field label="Code" error="That isn’t the code we sent."><OtpField length={6} defaultValue="420917" /></Field>;
export const Disabled = () => <Field label="Code" help={help} disabled><OtpField length={6} defaultValue="420917" /></Field>;
