import { Button as Base } from "@base-ui/react/button";
import { classes } from "../classes";
import "./button.css";

export type ButtonProps = Base.Props & { kind?: "primary" | "secondary" | "quiet" };

export const Button = ({ kind = "secondary", ...props }: ButtonProps) => <Base data-kind={kind} {...props} className={classes("button", props.className)} />;
