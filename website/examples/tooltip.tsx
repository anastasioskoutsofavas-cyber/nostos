import { IconButton } from "../../starter/src/button/IconButton";
import { Plus } from "../../starter/src/icons";
import { Tooltip } from "../../starter/src/tooltip/Tooltip";

export const TooltipExample = () => (
  <Tooltip text="New invoice">
    <IconButton label="New invoice"><Plus /></IconButton>
  </Tooltip>
);
