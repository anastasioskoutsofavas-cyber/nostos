import { ScrollArea as Base } from "@base-ui/react/scroll-area";
import { classes } from "../classes";
import "./scroll-area.css";

/** A box that holds more than it shows, with a scrollbar that looks the same in every browser. How tall it is, its place or you say. */
export const ScrollArea = ({ children, ...props }: Base.Root.Props) => (
  <Base.Root {...props} className={classes("scroll-area", props.className)}>
    <Base.Viewport className="scroll-area-view"><Base.Content className="scroll-area-content">{children}</Base.Content></Base.Viewport>
    <Base.Scrollbar className="scroll-area-bar"><Base.Thumb className="scroll-area-thumb" /></Base.Scrollbar>
  </Base.Root>
);
