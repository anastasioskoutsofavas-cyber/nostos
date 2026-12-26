"use client";

import { Slider as Base } from "@base-ui/react/slider";
import "../amount/amount.css";
import { classes } from "../classes";
import "../field/field.css";
import "./slider.css";

export type SliderProps = Base.Root.Props & { label: string; endLabels?: [from: string, to: string] };

/** A number to feel out rather than to type. Two numbers as its value make it a range, whose ends are called by its label and `endLabels`. */
export const Slider = ({ label, endLabels = ["from", "to"], ...props }: SliderProps) => {
  const values = [props.value ?? props.defaultValue ?? props.min ?? 0].flat();
  return (
    <Base.Root aria-disabled={props.disabled} {...props} className={classes("slider", props.className)}>
      <div className="amount-top">
        <Base.Label className="field-label">{label}</Base.Label>
        <Base.Value className="amount-value" />
      </div>
      <Base.Control className="slider-control">
        <Base.Track className="amount-track">
          <Base.Indicator className="amount-filled" />
          {values.map((_, i) => <Base.Thumb className="slider-thumb" key={i} index={i} {...(values.length > 1 ? { getAriaLabel: () => `${label}, ${endLabels[i ? 1 : 0]}`, getAriaValueText: (value: string) => value } : {})} />)}
        </Base.Track>
      </Base.Control>
    </Base.Root>
  );
};
