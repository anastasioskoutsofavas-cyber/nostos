"use client";

import { Combobox as Base } from "@base-ui/react/combobox";
import "../button/icon-button.css";
import { Down, Tick } from "../icons";
import "../input/input.css";
import type { Option } from "../options/option";
import "../options/options.css";

export type ComboboxProps = Omit<Base.Root.Props<Option>, "items" | "multiple" | "children"> & { options: Option[]; placeholder?: string };

/** One of many, found by typing. Its value is one of its options. */
export const Combobox = ({ options, placeholder = "Type to find", ...props }: ComboboxProps) => (
  <Base.Root items={options} {...props}>
    <Base.InputGroup className="input">
      <Base.Input className="input-line" placeholder={placeholder} />
      <Base.Trigger className="icon-button" aria-label="Show them all"><Down /></Base.Trigger>
    </Base.InputGroup>
    <Base.Portal>
      <Base.Positioner className="options-place" sideOffset={4}>
        <Base.Popup className="options">
          <Base.Empty><div className="options-none">Nothing by that name</div></Base.Empty>
          <Base.List>
            {(o: Option) => (
              <Base.Item className="option" key={o.value} value={o} disabled={o.disabled}>
                <span className="option-label">{o.label}</span>
                <Base.ItemIndicator className="option-tick" keepMounted><Tick /></Base.ItemIndicator>
              </Base.Item>
            )}
          </Base.List>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
