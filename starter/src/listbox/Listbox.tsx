// Base UI calls this one a preview: with a newer version its name and its parts may be others.
import { ListboxPreview as Base } from "@base-ui/react/listbox";
import "../field/field.css";
import { Tick } from "../icons";
import type { Option } from "../options/option";
import "../options/options.css";
import "./listbox.css";

export type ListboxProps = Omit<Base.Root.Props<string>, "children"> & { label: string; options: Option[] };

/** A list to choose from that stays open. In a form take Select: this one sends nothing. */
export const Listbox = ({ label, options, ...props }: ListboxProps) => (
  <Base.Root {...props}>
    <div className="field">
      <Base.Label className="field-label" data-disabled={props.disabled ? "" : undefined}>{label}</Base.Label>
      <Base.List className="listbox">
        {options.map((o) => (
          <Base.Item className="option" key={o.value} value={o.value} disabled={o.disabled}>
            <span className="option-label">{o.label}</span>
            <Base.ItemIndicator className="option-tick" keepMounted><Tick /></Base.ItemIndicator>
          </Base.Item>
        ))}
      </Base.List>
    </div>
  </Base.Root>
);
