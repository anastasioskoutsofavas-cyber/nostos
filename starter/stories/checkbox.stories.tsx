import { Checkbox, CheckboxGroup } from "../src/checkbox/Checkbox";

export default { title: "Atoms/Checkbox", parameters: { width: "17.5rem" } };
export const Off = () => <Checkbox label="Send me the news" />;
export const On = () => <Checkbox label="Send me the news" defaultChecked />;
export const Some = () => <Checkbox label="Send me the news" indeterminate />;
export const OffDisabled = () => <Checkbox label="Send me the news" disabled />;
export const OnDisabled = () => <Checkbox label="Send me the news" defaultChecked disabled />;
export const SomeDisabled = () => <Checkbox label="Send me the news" indeterminate disabled />;
export const Group = () => (
  <CheckboxGroup label="Tell me about" defaultValue={["comments"]}>
    <Checkbox value="comments" label="Comments" />
    <Checkbox value="invoices" label="Invoices" />
    <Checkbox value="news" label="News" />
  </CheckboxGroup>
);
/** The first one ticks them all, and shows when only some are. */
export const GroupWithAll = () => (
  <CheckboxGroup label="Tell me about" allValues={["comments", "invoices", "news"]} defaultValue={["comments"]}>
    <Checkbox parent label="Everything" />
    <Checkbox value="comments" label="Comments" />
    <Checkbox value="invoices" label="Invoices" />
    <Checkbox value="news" label="News" />
  </CheckboxGroup>
);
