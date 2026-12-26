import { Dialog as Base } from "@base-ui/react/dialog";
import "./dialog.css";

export type DialogWindowProps = { title: string; text?: string; children?: React.ReactNode; buttons?: React.ReactNode };
export type DialogProps = Omit<Base.Root.Props, "children"> & DialogWindowProps & { trigger?: React.ReactElement };

/** What it asks for goes in `children`, and its `buttons` at the end. Wrap one that closes it in `DialogClose`. */
export const Dialog = ({ trigger, title, text, children, buttons, ...props }: DialogProps) => (
  <Base.Root {...props}>
    {trigger ? <Base.Trigger render={trigger} /> : null}
    <DialogWindow title={title} text={text} buttons={buttons}>{children}</DialogWindow>
  </Base.Root>
);

/** The window itself, which an alert dialog shows too. */
export const DialogWindow = ({ title, text, children, buttons }: DialogWindowProps) => (
  <Base.Portal>
    <Base.Backdrop className="dialog-veil" />
    <Base.Popup className="dialog">
      <Base.Title className="dialog-title">{title}</Base.Title>
      {text ? <Base.Description className="dialog-text">{text}</Base.Description> : null}
      {children ? <div className="dialog-content">{children}</div> : null}
      {buttons ? <div className="dialog-buttons">{buttons}</div> : null}
    </Base.Popup>
  </Base.Portal>
);

export type DialogCloseProps = { children: React.ReactElement };

export const DialogClose = ({ children }: DialogCloseProps) => <Base.Close render={children} />;
