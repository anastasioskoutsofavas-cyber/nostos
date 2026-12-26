import { Field as Base } from "@base-ui/react/field";
import { classes } from "../classes";
import "./field.css";

export type FieldProps = Base.Root.Props & { label?: string; help?: string; error?: string };

/** A name, help and what is wrong, round any one control. Select and Slider bring their own name. */
export const Field = ({ label, help, error, children, ...props }: FieldProps) => (
  <Base.Root invalid={error ? true : undefined} {...props} className={classes("field", props.className)}>
    {label ? <Base.Label className="field-label">{label}</Base.Label> : null}
    {children}
    {help ? <Base.Description className="field-help">{help}</Base.Description> : null}
    {/* Without words of its own it shows what the browser or the server finds wrong. */}
    <Base.Error className="field-error" {...(error ? { match: true, children: error } : {})} />
  </Base.Root>
);
