import { Form as Base } from "@base-ui/react/form";
import { classes } from "../classes";
import "./form.css";

export type FormProps = Base.Props;

/** Fields, and the button that sends them. What the server finds wrong goes in `errors`, by each field's name. */
export const Form = (props: FormProps) => <Base {...props} className={classes("form", props.className)} />;
