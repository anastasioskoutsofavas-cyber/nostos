import { OTPField as Base } from "@base-ui/react/otp-field";
import { classes } from "../classes";
import "../input/input.css";
import "./otp-field.css";

export type OtpFieldProps = Base.Root.Props & { digitLabel?: (n: number, of: number) => string };

/** A code that was sent to someone, a box for each digit. */
export const OtpField = ({ length, digitLabel = (n, of) => `Digit ${n} of ${of}`, ...props }: OtpFieldProps) => (
  <Base.Root length={length} {...props} className={classes("otp-field", props.className)}>
    {Array.from({ length }, (_, i) => <Base.Input className="input" key={i} aria-label={i ? digitLabel(i + 1, length) : undefined} />)}
  </Base.Root>
);
