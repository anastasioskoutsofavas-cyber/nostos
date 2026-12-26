import { Button } from "../src/button/Button";
import { Tooltip } from "../src/tooltip/Tooltip";

export default { title: "Over the page/Tooltip" };
export const Open = () => <Tooltip text="Copies the link" defaultOpen><Button>Share</Button></Tooltip>;
