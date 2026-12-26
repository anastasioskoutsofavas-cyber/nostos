import { Fieldset as Base } from "@base-ui/react/fieldset";
import { classes } from "../classes";
import "./fieldset.css";

export type FieldsetProps = Base.Root.Props & { legend: string };

/** Fields that belong together, under one name. */
export const Fieldset = ({ legend, children, ...props }: FieldsetProps) => (
  <Base.Root {...props} className={classes("fieldset", props.className)}>
    <Base.Legend className="fieldset-legend">{legend}</Base.Legend>
    {children}
  </Base.Root>
);
