import { Field } from "../../starter/src/field/Field";
import { OtpField } from "../../starter/src/otp-field/OtpField";

export const OtpFieldExample = () => (
  <Field label="Code" help="We sent it to your phone.">
    <OtpField length={6} defaultValue="420917" />
  </Field>
);
