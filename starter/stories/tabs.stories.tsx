import { Tabs } from "../src/tabs/Tabs";

const tabs = [
  { value: "plans", label: "Plans", panel: "Three plans, one price each." },
  { value: "invoices", label: "Invoices", panel: "Every invoice since May." },
  { value: "cards", label: "Cards", panel: "One card, valid until 2029." },
];

export default { title: "Molecules/Tabs", parameters: { width: "22.5rem" } };
export const Rest = () => <Tabs tabs={tabs} />;
