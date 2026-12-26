import { ToggleGroup as Base } from "@base-ui/react/toggle-group";
import { classes } from "../classes";
import "./toggle-group.css";

/** Toggles that belong together: one of them at a time, or `multiple`. */
export const ToggleGroup = (props: Base.Props<string>) => <Base {...props} className={classes("toggle-group", props.className)} />;
