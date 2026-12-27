import { Button } from "../../starter/src/button/Button";
import { Dialog, DialogClose } from "../../starter/src/dialog/Dialog";
import { Field } from "../../starter/src/field/Field";
import { Input } from "../../starter/src/input/Input";

export const DialogExample = () => (
  <Dialog
    trigger={<Button>Share</Button>}
    title="Share this folder"
    text="They get a link, and can open everything in it."
    buttons={<DialogClose><Button kind="primary">Send the link</Button></DialogClose>}
  >
    <Field label="Email"><Input type="email" placeholder="ada@example.com" /></Field>
  </Dialog>
);
