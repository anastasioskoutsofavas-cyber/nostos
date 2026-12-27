import { Meter } from "../src/meter/Meter";

export default { title: "Molecules/Meter", parameters: { width: "17.5rem" } };
export const Rest = () => <Meter label="Space used" value={64} />;
