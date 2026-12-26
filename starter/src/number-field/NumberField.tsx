import { NumberField as Base } from "@base-ui/react/number-field";
import "../button/icon-button.css";
import { classes } from "../classes";
import { Dash, Plus } from "../icons";
import "../input/input.css";
import "./number-field.css";

export type NumberFieldProps = Base.Root.Props & { roleDescription?: string; decrementLabel?: string; incrementLabel?: string };

/** A number, with a button for one less and one for one more. */
export const NumberField = ({ roleDescription = "Number field", decrementLabel = "Decrease", incrementLabel = "Increase", ...props }: NumberFieldProps) => (
  <Base.Root {...props} className={classes("number-field", props.className)}>
    <Base.Group className="input">
      <Base.Input className="input-line" aria-roledescription={roleDescription} />
      <div className="input-ends">
        <Base.Decrement className="icon-button" aria-label={decrementLabel}><Dash /></Base.Decrement>
        <Base.Increment className="icon-button" aria-label={incrementLabel}><Plus /></Base.Increment>
      </div>
    </Base.Group>
  </Base.Root>
);
