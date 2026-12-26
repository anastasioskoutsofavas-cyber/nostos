"use client";

import { Autocomplete as Base } from "@base-ui/react/autocomplete";
import { Search } from "../icons";
import "../input/input.css";
import "../options/options.css";

export type AutocompleteProps = Omit<Base.Root.Props<string>, "items" | "children"> & { items: string[]; placeholder?: string; empty?: string };

/** A line to write anything in, with words that finish it. `empty` is what it says when none does. */
export const Autocomplete = ({ items, placeholder, empty = "Nothing like that yet", ...props }: AutocompleteProps) => (
  <Base.Root items={items} {...props}>
    <Base.InputGroup className="input">
      <Base.Icon className="input-start"><Search /></Base.Icon>
      <Base.Input className="input-line" placeholder={placeholder} />
    </Base.InputGroup>
    <Base.Portal>
      <Base.Positioner className="options-place" sideOffset={4}>
        <Base.Popup className="options">
          <Base.Empty><div className="options-none">{empty}</div></Base.Empty>
          <Base.List>
            {(item: string) => <Base.Item className="option" key={item} value={item}>{item}</Base.Item>}
          </Base.List>
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
