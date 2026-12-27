import { AlertDialog } from "../../starter/src/alert-dialog/AlertDialog";
import { Button } from "../../starter/src/button/Button";
import { DialogClose } from "../../starter/src/dialog/Dialog";

export const AlertDialogExample = () => (
  <AlertDialog
    trigger={<Button>Delete</Button>}
    title="Delete this invoice?"
    text="It goes for everyone, and it can’t be brought back."
    buttons={<>
      <DialogClose><Button>Keep it</Button></DialogClose>
      <DialogClose><Button kind="primary">Delete</Button></DialogClose>
    </>}
  />
);
