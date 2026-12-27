import { Button } from "../../starter/src/button/Button";
import { toast } from "../../starter/src/toast/Toast";

export const ToastExample = () => (
  <Button onClick={() => toast.add({ title: "Invoice sent", description: "Harbour Ltd has it in a minute.", actionProps: { children: "Undo" } })}>
    Send it
  </Button>
);
