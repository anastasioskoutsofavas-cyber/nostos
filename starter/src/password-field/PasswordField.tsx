// Base UI calls this one a preview: with a newer version its name and its parts may be others.
import { PasswordFieldPreview as Base } from "@base-ui/react/password-field";
import "../button/icon-button.css";
import { classes } from "../classes";
import { Eye, EyeOff } from "../icons";
import "../input/input.css";

export type PasswordFieldProps = Base.Input.Props & Pick<Base.Root.Props, "revealed" | "defaultRevealed" | "onRevealedChange"> & { toggleLabel?: string };

/** A line for a password, with a button that shows it. */
export const PasswordField = ({ revealed, defaultRevealed, onRevealedChange, toggleLabel = "Show password", ...props }: PasswordFieldProps) => (
  <Base.Root {...{ revealed, defaultRevealed, onRevealedChange }}>
    <Base.Group className="input">
      <Base.Input {...props} className={classes("input-line", props.className)} />
      <Base.Toggle className="icon-button" aria-label={toggleLabel}>
        <Base.ToggleIndicator className="input-start" match="off"><EyeOff /></Base.ToggleIndicator>
        <Base.ToggleIndicator className="input-start" match="on"><Eye /></Base.ToggleIndicator>
      </Base.Toggle>
    </Base.Group>
  </Base.Root>
);
