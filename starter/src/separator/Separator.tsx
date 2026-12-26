import { Separator as Base } from "@base-ui/react/separator";
import { classes } from "../classes";
import "./separator.css";

export type SeparatorProps = Base.Props;

/** A thin line between things. Between things in a row, `orientation="vertical"`. */
export const Separator = (props: SeparatorProps) => <Base {...props} className={classes("separator", props.className)} />;
