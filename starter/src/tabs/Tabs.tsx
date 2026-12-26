import { Tabs as Base } from "@base-ui/react/tabs";
import { classes } from "../classes";
import "./tabs.css";

export type TabsProps = Base.Root.Props & { tabs: { value: string; label: string; panel: React.ReactNode }[] };

export const Tabs = ({ tabs, ...props }: TabsProps) => (
  <Base.Root defaultValue={tabs[0]?.value} {...props} className={classes("tabs", props.className)}>
    <Base.List className="tab-list">
      {tabs.map((t) => <Base.Tab className="tab" key={t.value} value={t.value}>{t.label}</Base.Tab>)}
    </Base.List>
    {tabs.map((t) => <Base.Panel className="tab-panel" key={t.value} value={t.value}>{t.panel}</Base.Panel>)}
  </Base.Root>
);
