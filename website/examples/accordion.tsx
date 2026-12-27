import { Accordion, AccordionItem } from "../../starter/src/accordion/Accordion";

export const AccordionExample = () => (
  <Accordion defaultValue={["remind"]}>
    <AccordionItem value="remind" title="Who gets the reminders?">Whoever got the invoice, and you get a copy.</AccordionItem>
    <AccordionItem value="copy" title="Can I send one again?">Yes, as often as you like. It keeps its number.</AccordionItem>
  </Accordion>
);
