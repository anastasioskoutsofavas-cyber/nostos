import { Button } from "../src/button/Button";
import { toast, Toasts } from "../src/toast/Toast";

const now = () => void toast.add({ title: "Sending them now" });
const waiting = { title: "Two invoices wait to be sent", description: "They go when you’re online again.", timeout: 0, actionProps: { children: "Try now", onClick: now } };
const say = () => void toast.add(waiting);
const warn = () => void toast.add({ ...waiting, type: "error", priority: "high" });

export default { title: "Over the page/Toast" };
export const Plain = { render: () => <Toasts><Button onClick={say}>Say it again</Button></Toasts>, play: async () => say() };
export const Error = { render: () => <Toasts><Button onClick={warn}>Say it again</Button></Toasts>, play: async () => warn() };
