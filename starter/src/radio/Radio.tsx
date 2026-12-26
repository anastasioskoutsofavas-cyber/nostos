import { Radio as Base } from "@base-ui/react/radio";
import { RadioGroup as BaseGroup } from "@base-ui/react/radio-group";
import { useId } from "react";
import { classes } from "../classes";
import "../field/field.css";
import "./radio.css";

export type RadioProps = Base.Root.Props & { label: string };

export const Radio = ({ label, ...props }: RadioProps) => (
  <label className="radio">
    <Base.Root {...props} className={classes("radio-ring", props.className)}>
      <Base.Indicator className="radio-dot" keepMounted />
    </Base.Root>
    <span className="radio-label">{label}</span>
  </label>
);

export type RadioGroupProps = BaseGroup.Props & { label: string };

export const RadioGroup = ({ label, children, ...props }: RadioGroupProps) => {
  const id = useId();
  return (
    <BaseGroup aria-labelledby={id} {...props} className={classes("radio-group", props.className)}>
      <div className="field-label" id={id}>{label}</div>
      {children}
    </BaseGroup>
  );
};
