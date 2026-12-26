import { Switch as Base } from "@base-ui/react/switch";
import { classes } from "../classes";
import "./switch.css";

export type SwitchProps = Base.Root.Props & { label: string };

export const Switch = ({ label, ...props }: SwitchProps) => (
  <label className="switch">
    <Base.Root {...props} className={classes("switch-track", props.className)}>
      <Base.Thumb className="switch-thumb" />
    </Base.Root>
    <span className="switch-label">{label}</span>
  </label>
);
