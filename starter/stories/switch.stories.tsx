import { Switch } from "../src/switch/Switch";

export default { title: "Forms/Switch", parameters: { width: "17.5rem" } };
export const Off = () => <Switch label="Notifications" />;
export const On = () => <Switch label="Notifications" defaultChecked />;
export const OffDisabled = () => <Switch label="Notifications" disabled />;
export const OnDisabled = () => <Switch label="Notifications" defaultChecked disabled />;
