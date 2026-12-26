import { Toolbar as Base } from "@base-ui/react/toolbar";
import { Button } from "../button/Button";
import { classes } from "../classes";
import "../separator/separator.css";
import "./toolbar.css";

export type ToolbarProps = Base.Root.Props;
export type ToolbarButtonProps = Base.Button.Props;
export type ToolbarLinkProps = Base.Link.Props;

/** What can be done with something, in one row. The arrow keys move along it, and Tab goes past it. */
export const Toolbar = (props: ToolbarProps) => <Base.Root {...props} className={classes("toolbar", props.className)} />;

/** A button of it. Anything else that is pressed goes in the same way: `render={<Toggle />}`. */
export const ToolbarButton = (props: ToolbarButtonProps) => <Base.Button render={<Button kind="quiet" />} {...props} />;

export const ToolbarLink = (props: ToolbarLinkProps) => <Base.Link {...props} className={classes("toolbar-link", props.className)} />;
export const ToolbarLine = () => <Base.Separator className="separator" />;
