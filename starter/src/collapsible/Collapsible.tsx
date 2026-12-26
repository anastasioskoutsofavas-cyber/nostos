"use client";

import { Collapsible as Base } from "@base-ui/react/collapsible";
import { classes } from "../classes";
import { Down, Right } from "../icons";
import "./collapsible.css";

export type CollapsibleProps = Base.Root.Props & { label: string; children: React.ReactNode };

/** What most people don't need, behind one line. */
export const Collapsible = ({ label, children, ...props }: CollapsibleProps) => (
  <Base.Root {...props} className={classes("collapsible", props.className)}>
    <Base.Trigger className="collapsible-button" render={(button, { open }) => <button {...button}>{open ? <Down /> : <Right />}<span>{label}</span></button>} />
    <Base.Panel className="collapsible-panel" hiddenUntilFound><div className="collapsible-content">{children}</div></Base.Panel>
  </Base.Root>
);
