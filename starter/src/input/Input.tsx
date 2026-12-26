import { Input as Base } from "@base-ui/react/input";
import { classes } from "../classes";
import "./input.css";

export type InputProps = Base.Props;

/** A line to write in. A Field round it gives it a name. */
export const Input = (props: InputProps) => <Base {...props} className={classes("input", props.className)} />;
