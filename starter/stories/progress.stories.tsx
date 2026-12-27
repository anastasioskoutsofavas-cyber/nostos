import { Progress } from "../src/progress/Progress";

export default { title: "Molecules/Progress", parameters: { width: "17.5rem" } };
export const Known = () => <Progress label="Sending your invoices" value={40} />;
export const Unknown = () => <Progress label="Sending your invoices" value={null} />;
