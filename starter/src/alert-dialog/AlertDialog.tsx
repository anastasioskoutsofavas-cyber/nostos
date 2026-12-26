import { AlertDialog as Base } from "@base-ui/react/alert-dialog";
import { DialogWindow } from "../dialog/Dialog";

export type AlertDialogProps = Omit<Base.Root.Props, "children"> & { trigger?: React.ReactElement; title: string; text: string; buttons: React.ReactNode };

/** Asks before something that can't be taken back. Only its `buttons` close it, each in a `DialogClose`. */
export const AlertDialog = ({ trigger, title, text, buttons, ...props }: AlertDialogProps) => (
  <Base.Root {...props}>
    {trigger ? <Base.Trigger render={trigger} /> : null}
    <DialogWindow title={title} text={text} buttons={buttons} />
  </Base.Root>
);
