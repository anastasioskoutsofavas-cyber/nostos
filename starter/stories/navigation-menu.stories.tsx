import { NavigationGroup, NavigationLink, NavigationMenu, NavigationPage } from "../src/navigation-menu/NavigationMenu";

const Main = ({ open }: { open?: string }) => (
  <NavigationMenu aria-label="Main" defaultValue={open}>
    <NavigationLink href="#prices" active>Prices</NavigationLink>
    <NavigationGroup label="Guides" value="guides">
      <NavigationPage href="#first" title="First invoice" text="From your name to the first payment." />
      <NavigationPage href="#late" title="Late payments" text="What to send, and when to send it." />
      <NavigationPage href="#taxes" title="Taxes" text="What goes on an invoice in your country." />
    </NavigationGroup>
    <NavigationLink href="#help">Help</NavigationLink>
  </NavigationMenu>
);

export default { title: "Organisms/Navigation menu" };
export const Rest = () => <Main />;
export const Open = () => <Main open="guides" />;
