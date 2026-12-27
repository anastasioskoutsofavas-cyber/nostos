import { NavigationMenu, NavigationLink, NavigationGroup, NavigationPage } from "../../starter/src/navigation-menu/NavigationMenu";

export const NavigationMenuExample = () => (
  <NavigationMenu aria-label="Example">
    <NavigationLink href="#invoices" active>Invoices</NavigationLink>
    <NavigationGroup label="Guides">
      <NavigationPage href="#first" title="First invoice" text="From your name to the first payment." />
      <NavigationPage href="#late" title="Late payments" text="What to send, and when to send it." />
    </NavigationGroup>
    <NavigationLink href="#help">Help</NavigationLink>
  </NavigationMenu>
);
