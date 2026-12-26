import { Meter as Base } from "@base-ui/react/meter";
import "../amount/amount.css";
import { classes } from "../classes";
import "../field/field.css";

export type MeterProps = Base.Root.Props & { label: string };

/** How much of something is taken: space, places, a budget. For what is still going on, use Progress. */
export const Meter = ({ label, ...props }: MeterProps) => (
  <Base.Root {...props} className={classes("amount", props.className)}>
    <div className="amount-top">
      <Base.Label className="field-label">{label}</Base.Label>
      <Base.Value className="amount-value" />
    </div>
    <Base.Track className="amount-track"><Base.Indicator className="amount-filled" /></Base.Track>
  </Base.Root>
);
