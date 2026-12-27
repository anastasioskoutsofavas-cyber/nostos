import { state } from "./shown.ts";

/** One of the Storybook's examples, at work on a part's page. */
export default function State({ of }: { of: string }) {
  const It = state.use(of);
  return <It />;
}
export const ready = ({ of }: { of: string }) => state.ask(of);
