"use client";

import { Accordion as Base } from "@base-ui/react/accordion";
import { classes } from "../classes";
import { Dash, Plus } from "../icons";
import "./accordion.css";

export type AccordionProps = Base.Root.Props;

/** Questions with their answers under them, one open at a time, or more with `multiple`. The browser's own search finds the closed ones too. */
export const Accordion = (props: AccordionProps) => <Base.Root hiddenUntilFound {...props} className={classes("accordion", props.className)} />;

export type AccordionItemProps = Omit<Base.Item.Props, "title" | "children"> & { title: string; children: React.ReactNode };

export const AccordionItem = ({ title, children, ...props }: AccordionItemProps) => (
  <Base.Item {...props} className={classes("accordion-item", props.className)}>
    <Base.Header className="accordion-top">
      <Base.Trigger className="accordion-button" render={(button, { open }) => <button {...button}><span className="accordion-title">{title}</span>{open ? <Dash /> : <Plus />}</button>} />
    </Base.Header>
    <Base.Panel className="accordion-panel"><div className="accordion-text">{children}</div></Base.Panel>
  </Base.Item>
);
