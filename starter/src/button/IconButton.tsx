import { Button as Base } from "@base-ui/react/button";
import { classes } from "../classes";
import "./icon-button.css";

export type IconButtonProps = Base.Props & { label: string };

/** A small button that shows an icon only. `label` says what it does to who can't see that. */
export const IconButton = ({ label, ...props }: IconButtonProps) => <Base aria-label={label} {...props} className={classes("icon-button", props.className)} />;
