"use client";

import { Checkbox as Base } from "@base-ui/react/checkbox";
import { CheckboxGroup as BaseGroup } from "@base-ui/react/checkbox-group";
import { useId } from "react";
import { classes } from "../classes";
import "../field/field.css";
import { Dash, Tick } from "../icons";
import "./checkbox.css";

export type CheckboxProps = Base.Root.Props & { label: string };

export const Checkbox = ({ label, ...props }: CheckboxProps) => (
  <label className="checkbox">
    <Base.Root {...props} className={classes("checkbox-box", props.className)}>
      <Base.Indicator className="checkbox-mark" keepMounted render={(span, { indeterminate }) => <span {...span}>{indeterminate ? <Dash /> : <Tick />}</span>} />
    </Base.Root>
    <span className="checkbox-label">{label}</span>
  </label>
);

export type CheckboxGroupProps = BaseGroup.Props & { label: string };

/** A few to tick. Give it `allValues`, and the checkbox in it with `parent` ticks them all. */
export const CheckboxGroup = ({ label, children, ...props }: CheckboxGroupProps) => {
  const id = useId();
  return (
    <BaseGroup aria-labelledby={id} {...props} className={classes("checkbox-group", props.className)}>
      <div className="field-label" id={id}>{label}</div>
      {children}
    </BaseGroup>
  );
};
