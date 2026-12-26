import { Button } from "../src/button/Button";
import { DialogClose } from "../src/dialog/Dialog";
import { asByPointer } from "./by-pointer";
import { AlertDialog } from "../src/alert-dialog/AlertDialog";

export default { title: "Over the page/Alert dialog" };
export const Open = {
  render: () => (
    <AlertDialog
      trigger={<Button>Delete</Button>}
      title="Delete this invoice?"
      text="It goes for everyone, and it can’t be brought back."
      buttons={<>
        <DialogClose><Button>Keep it</Button></DialogClose>
        <DialogClose><Button kind="primary">Delete</Button></DialogClose>
      </>}
      defaultOpen
    />
  ),
  play: asByPointer(".dialog"),
};
