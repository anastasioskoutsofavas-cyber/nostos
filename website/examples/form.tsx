import { Button } from "../../starter/src/button/Button";
import { Field } from "../../starter/src/field/Field";
import { Form } from "../../starter/src/form/Form";
import { Input } from "../../starter/src/input/Input";
import { toast } from "../../starter/src/toast/Toast";

export const FormExample = () => (
  <Form onSubmit={(e) => { e.preventDefault(); toast.add({ title: "Invoice sent" }); }}>
    <Field label="Name"><Input required placeholder="Ada Lovelace" /></Field>
    <Field label="Email" help="Only for the receipt."><Input type="email" required placeholder="ada@example.com" /></Field>
    <Button type="submit" kind="primary">Send</Button>
  </Form>
);
