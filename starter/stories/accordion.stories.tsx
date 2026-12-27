import { Accordion, AccordionItem } from "../src/accordion/Accordion";

const Questions = ({ disabled }: { disabled?: boolean }) => (
  <Accordion defaultValue={["late"]} disabled={disabled}>
    <AccordionItem value="late" title="When is an invoice late?">The day after its due date. We send a reminder that morning, and another a week later.</AccordionItem>
    <AccordionItem value="change" title="Can I change one I’ve sent?">Yes, until it is paid. Whoever has it gets a note of what changed.</AccordionItem>
    <AccordionItem value="stop" title="What happens when I leave?">You take every invoice with you, in one file.</AccordionItem>
  </Accordion>
);

export default { title: "Organisms/Accordion", parameters: { width: "25rem" } };
export const Rest = () => <Questions />;
export const Disabled = () => <Questions disabled />;
