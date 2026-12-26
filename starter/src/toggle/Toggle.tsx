import { Toggle as Base } from "@base-ui/react/toggle";
import "../button/button.css";
import { classes } from "../classes";

/** A button that stays pressed until it is pressed again. One with an icon only needs a name: `aria-label`. */
export const Toggle = (props: Base.Props) => <Base {...props} className={classes("button", props.className)} />;
