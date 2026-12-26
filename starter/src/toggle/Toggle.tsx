import { Toggle as Base } from "@base-ui/react/toggle";
import "../button/button.css";
import { classes } from "../classes";

export type ToggleProps = Base.Props;

/** A button that stays pressed until it is pressed again. One with an icon only needs a name: `aria-label`. */
export const Toggle = (props: ToggleProps) => <Base {...props} className={classes("button", props.className)} />;
