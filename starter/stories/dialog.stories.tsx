import { Button } from "../src/button/Button";
import { Field } from "../src/field/Field";
import { Input } from "../src/input/Input";
import { asByPointer } from "./by-pointer";
import { Dialog, DialogClose } from "../src/dialog/Dialog";

export default { title: "Over the page/Dialog" };
export const Open = {
  render: () => (
    <Dialog
      trigger={<Button>Share</Button>}
      title="Share this folder"
      text="They get a link, and can open everything in it."
      buttons={<>
        <DialogClose><Button>Cancel</Button></DialogClose>
        <DialogClose><Button kind="primary">Send the link</Button></DialogClose>
      </>}
      defaultOpen
      modal={false}
    >
      <Field label="Email" help="For more than one, put commas between them."><Input type="email" placeholder="ada@example.com" /></Field>
    </Dialog>
  ),
  play: asByPointer(".dialog"),
};
