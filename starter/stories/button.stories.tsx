import { Button } from "../src/button/Button";

export default { title: "Actions/Button" };
export const Primary = () => <Button kind="primary">Save</Button>;
export const Secondary = () => <Button>Save</Button>;
export const Quiet = () => <Button kind="quiet">Save</Button>;
export const PrimaryDisabled = () => <Button kind="primary" disabled>Save</Button>;
export const SecondaryDisabled = () => <Button disabled>Save</Button>;
export const QuietDisabled = () => <Button kind="quiet" disabled>Save</Button>;
