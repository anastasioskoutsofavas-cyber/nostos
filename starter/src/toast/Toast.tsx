"use client";

import { Toast as Base } from "@base-ui/react/toast";
import { Button } from "../button/Button";
import "../button/icon-button.css";
import { Cross } from "../icons";
import "./toast.css";

/**
 * Shows one from anywhere: `toast.add({ title: "Invoice sent" })`. `actionProps` give it a button, and `type: "error"` makes
 * it one that says what went wrong: add `priority: "high"` there, and it is read out at once.
 */
export const toast = Base.createToastManager();

export type ToastsProps = Omit<Base.Provider.Props, "toastManager">;

/** The place where they show. It stands in the page once. */
export const Toasts = ({ children, ...props }: ToastsProps) => (
  <Base.Provider toastManager={toast} {...props}>
    {children}
    <Base.Portal>
      <Base.Viewport className="toasts"><Shown /></Base.Viewport>
    </Base.Portal>
  </Base.Provider>
);

const Shown = () =>
  Base.useToastManager().toasts.map((t) => (
    <Base.Root className="toast" key={t.id} toast={t}>
      <Base.Content className="toast-content">
        <div className="toast-words">
          <Base.Title className="toast-title" />
          <Base.Description className="toast-text" />
        </div>
        <Base.Action render={<Button />} />
        <Base.Close className="icon-button" aria-label="Close"><Cross /></Base.Close>
      </Base.Content>
    </Base.Root>
  ));
