import { Button } from "../src/button/Button";
import { Checkbox, CheckboxGroup } from "../src/checkbox/Checkbox";
import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";
import { asByPointer } from "./by-pointer";
import { Drawer } from "../src/drawer/Drawer";

export default { title: "Over the page/Drawer" };
export const Open = {
  render: () => (
    <Drawer trigger={<Button>Filters</Button>} title="Filters" defaultOpen modal={false}>
      <Field label="Sent to" help="A name, or a part of one."><Input placeholder="Anyone" /></Field>
      <CheckboxGroup label="Status" defaultValue={["late"]}>
        <Checkbox value="paid" label="Paid" />
        <Checkbox value="sent" label="Sent" />
        <Checkbox value="late" label="Late" />
      </CheckboxGroup>
      <Button kind="primary">Show 3 invoices</Button>
    </Drawer>
  ),
  play: asByPointer(".drawer"),
};
