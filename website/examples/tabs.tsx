import { Tabs } from "../../starter/src/tabs/Tabs";

export const TabsExample = () => (
  <Tabs
    tabs={[
      { value: "plans", label: "Plans", panel: "Three plans, one price each." },
      { value: "invoices", label: "Invoices", panel: "Every invoice since May." },
      { value: "cards", label: "Cards", panel: "One card, valid until 2029." },
    ]}
  />
);
