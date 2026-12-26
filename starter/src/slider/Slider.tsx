"use client";

import { Slider as Base } from "@base-ui/react/slider";
import "../amount/amount.css";
import { classes } from "../classes";
import "../field/field.css";
import "./slider.css";

export type SliderProps = Base.Root.Props & { label: string };

/** A number to feel out rather than to type. Two numbers as its value make it a range. */
export const Slider = ({ label, ...props }: SliderProps) => {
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
          {values.map((_, i) => <Base.Thumb className="slider-thumb" key={i} index={i} getAriaLabel={values.length > 1 ? () => `${label}, ${i ? "to" : "from"}` : undefined} />)}
        </Base.Track>
      </Base.Control>
    </Base.Root>
  );
};
