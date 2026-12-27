import { Collapsible } from "../../starter/src/collapsible/Collapsible";
import { Field } from "../../starter/src/field/Field";
import { Input } from "../../starter/src/input/Input";

export const CollapsibleExample = () => (
  <Collapsible label="More settings" defaultOpen>
    <Field label="Your reference" help="It goes in the corner."><Input placeholder="PO 2048" /></Field>
  </Collapsible>
);
