import { Cross } from "../src/icons";
import { IconButton } from "../src/button/IconButton";

export default { title: "Atoms/Icon button" };
export const Rest = () => <IconButton label="Close"><Cross /></IconButton>;
export const Disabled = () => <IconButton label="Close" disabled><Cross /></IconButton>;
