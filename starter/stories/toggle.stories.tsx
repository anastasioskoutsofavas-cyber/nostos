import { Toggle } from "../src/toggle/Toggle";

export default { title: "Actions/Toggle" };
export const Off = () => <Toggle>Pin</Toggle>;
export const On = () => <Toggle defaultPressed>Pin</Toggle>;
export const OffDisabled = () => <Toggle disabled>Pin</Toggle>;
export const OnDisabled = () => <Toggle defaultPressed disabled>Pin</Toggle>;
