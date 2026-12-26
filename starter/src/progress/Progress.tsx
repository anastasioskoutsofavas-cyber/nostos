import { Progress as Base } from "@base-ui/react/progress";
import "../amount/amount.css";
import { classes } from "../classes";
import "../field/field.css";
import "./progress.css";

export type ProgressProps = Base.Root.Props & { label: string };

/** How far something has come that takes a while. While nobody knows, `value={null}`. */
export const Progress = ({ label, ...props }: ProgressProps) => (
  <Base.Root {...props} className={classes("amount", props.className)}>
    <div className="amount-top">
      <Base.Label className="field-label">{label}</Base.Label>
      <Base.Value className="amount-value" />
    </div>
    <Base.Track className="amount-track progress-track"><Base.Indicator className="amount-filled progress-filled" /></Base.Track>
  </Base.Root>
);
