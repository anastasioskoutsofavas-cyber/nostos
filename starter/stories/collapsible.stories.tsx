import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";
import { Collapsible, type CollapsibleProps } from "../src/collapsible/Collapsible";

const Settings = (props: Partial<CollapsibleProps>) => (
  <Collapsible label="More settings" {...props}>
    <Field label="Your reference" help="It goes in the corner of the invoice."><Input placeholder="PO 2048" /></Field>
  </Collapsible>
);

export default { title: "Organisms/Collapsible", parameters: { width: "17.5rem" } };
export const Open = () => <Settings defaultOpen />;
export const Closed = () => <Settings />;
export const OpenDisabled = () => <Settings defaultOpen disabled />;
export const ClosedDisabled = () => <Settings disabled />;
