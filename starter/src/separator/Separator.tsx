import { Separator as Base } from "@base-ui/react/separator";
import { classes } from "../classes";
import "./separator.css";

/** A thin line between things. Between things in a row, `orientation="vertical"`. */
export const Separator = (props: Base.Props) => <Base {...props} className={classes("separator", props.className)} />;
