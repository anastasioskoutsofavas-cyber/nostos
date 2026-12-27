import { Button } from "../../starter/src/button/Button";
import { Drawer } from "../../starter/src/drawer/Drawer";
import { Field } from "../../starter/src/field/Field";
import { Input } from "../../starter/src/input/Input";
import { Slider } from "../../starter/src/slider/Slider";

export const DrawerExample = () => (
  <Drawer trigger={<Button>Filters</Button>} title="Filters">
    <Field label="Sent to" help="A name, or a part of one."><Input placeholder="Anyone" /></Field>
    <Slider label="Amount" defaultValue={[20, 70]} />
  </Drawer>
);
