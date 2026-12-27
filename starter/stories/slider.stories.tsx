import { Slider } from "../src/slider/Slider";

export default { title: "Molecules/Slider", parameters: { width: "17.5rem" } };
export const One = () => <Slider label="Volume" defaultValue={40} />;
export const OneDisabled = () => <Slider label="Volume" defaultValue={40} disabled />;
export const Two = () => <Slider label="Price" defaultValue={[20, 70]} />;
export const TwoDisabled = () => <Slider label="Price" defaultValue={[20, 70]} disabled />;
