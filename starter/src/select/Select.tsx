import { Select as Base } from "@base-ui/react/select";
import "../field/field.css";
import { Down, Tick } from "../icons";
import "../input/input.css";
import type { Option } from "../options/option";
import "../options/options.css";
import "./select.css";

export type SelectProps = Omit<Base.Root.Props<string>, "items" | "multiple"> & { label: string; options: Option[]; placeholder?: string };

export const Select = ({ label, options, placeholder = "Choose", ...props }: SelectProps) => (
  <Base.Root items={options} {...props}>
    <div className="field">
      <Base.Label className="field-label">{label}</Base.Label>
      <Base.Trigger className="input select">
        <Base.Value className="select-value" placeholder={placeholder} />
        <Base.Icon className="input-arrow"><Down /></Base.Icon>
      </Base.Trigger>
    </div>
    <Base.Portal>
      <Base.Positioner className="options-place" sideOffset={4} alignItemWithTrigger={false}>
        <Base.Popup className="options">
          <Base.List>
            {options.map((o) => (
              <Base.Item className="option" key={o.value} value={o.value} disabled={o.disabled}>
                <Base.ItemText className="option-label">{o.label}</Base.ItemText>
                <Base.ItemIndicator className="option-tick" keepMounted><Tick /></Base.ItemIndicator>
              </Base.Item>
            ))}
          </Base.List>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
