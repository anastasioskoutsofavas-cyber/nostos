import { OTPField as Base } from "@base-ui/react/otp-field";
import { classes } from "../classes";
import "../input/input.css";
import "./otp-field.css";

export type OtpFieldProps = Base.Root.Props;

/** A code that was sent to someone, a box for each digit. */
export const OtpField = ({ length, ...props }: OtpFieldProps) => (
  <Base.Root length={length} {...props} className={classes("otp-field", props.className)}>
    {Array.from({ length }, (_, i) => <Base.Input className="input" key={i} aria-label={i ? `Digit ${i + 1} of ${length}` : undefined} />)}
  </Base.Root>
);
