import { Button } from "../src/button/Button";
import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";
import { Form } from "../src/form/Form";

const stay = (e: React.FormEvent) => e.preventDefault();

export default { title: "Organisms/Form", parameters: { width: "17.5rem" } };
export const Rest = () => (
  <Form onSubmit={stay}>
    <Field label="Name" name="name" help="As it should appear on the invoice."><Input required placeholder="Ada Lovelace" /></Field>
    <Field label="Email" name="email" help="Only for the receipt."><Input type="email" required placeholder="ada@example.com" /></Field>
    <Button type="submit" kind="primary">Send</Button>
  </Form>
);
/** What the server found, shown at its field. */
export const Refused = () => (
  <Form onSubmit={stay} errors={{ email: "This address is in use already." }}>
    <Field label="Name" name="name" help="As it should appear on the invoice."><Input required defaultValue="Ada Lovelace" /></Field>
    <Field label="Email" name="email" help="Only for the receipt."><Input type="email" required defaultValue="ada@example.com" /></Field>
    <Button type="submit" kind="primary">Send</Button>
  </Form>
);
