// All the parts on one page: change a token and see it everywhere at once.
import { Accordion, AccordionItem } from "../src/accordion/Accordion";
import { AlertDialog } from "../src/alert-dialog/AlertDialog";
import { Autocomplete } from "../src/autocomplete/Autocomplete";
import { Avatar } from "../src/avatar/Avatar";
import { Button } from "../src/button/Button";
import { IconButton } from "../src/button/IconButton";
import { Checkbox, CheckboxGroup } from "../src/checkbox/Checkbox";
import { Collapsible } from "../src/collapsible/Collapsible";
import { Combobox } from "../src/combobox/Combobox";
import { ContextMenu } from "../src/context-menu/ContextMenu";
import { Dialog, DialogClose } from "../src/dialog/Dialog";
import { Drawer } from "../src/drawer/Drawer";
import { Field } from "../src/field/Field";
import { Fieldset } from "../src/fieldset/Fieldset";
import { Form } from "../src/form/Form";
import { Plus } from "../src/icons";
import { Input } from "../src/input/Input";
import { Listbox } from "../src/listbox/Listbox";
import { Menu, MenuItem, MenuLine } from "../src/menu/Menu";
import { Menubar, MenubarItem } from "../src/menubar/Menubar";
import { Meter } from "../src/meter/Meter";
import { NavigationGroup, NavigationLink, NavigationMenu, NavigationPage } from "../src/navigation-menu/NavigationMenu";
import { NumberField } from "../src/number-field/NumberField";
import { OtpField } from "../src/otp-field/OtpField";
import { PasswordField } from "../src/password-field/PasswordField";
import { Popover } from "../src/popover/Popover";
import { PreviewCard } from "../src/preview-card/PreviewCard";
import { Progress } from "../src/progress/Progress";
import { Radio, RadioGroup } from "../src/radio/Radio";
import { ScrollArea } from "../src/scroll-area/ScrollArea";
import { Select } from "../src/select/Select";
import { Separator } from "../src/separator/Separator";
import { Slider } from "../src/slider/Slider";
import { Switch } from "../src/switch/Switch";
import { Tabs } from "../src/tabs/Tabs";
import { toast, Toasts } from "../src/toast/Toast";
import { Toggle } from "../src/toggle/Toggle";
import { ToggleGroup } from "../src/toggle-group/ToggleGroup";
import { Toolbar, ToolbarButton, ToolbarLine, ToolbarLink } from "../src/toolbar/Toolbar";
import { Tooltip } from "../src/tooltip/Tooltip";
import "./start.css";

const cities = [{ value: "ath", label: "Athens" }, { value: "lis", label: "Lisbon" }, { value: "lju", label: "Ljubljana" }, { value: "rey", label: "Reykjavík" }];
const countries = [{ value: "gr", label: "Greece" }, { value: "pt", label: "Portugal" }, { value: "is", label: "Iceland" }];
const tides = [{ value: "low", label: "Low tide" }, { value: "high", label: "High tide" }, { value: "slack", label: "Slack water" }];
const plans = [
  { value: "plan", label: "Plan", panel: "One plan, for as many people as you like." },
  { value: "receipts", label: "Receipts", panel: "Nothing to pay yet." },
  { value: "card", label: "Card", panel: "No card on file." },
];

const send = (e: React.FormEvent) => {
  e.preventDefault();
  toast.add({ title: "Invoice sent", description: "Harbour Ltd has it in a minute.", actionProps: { children: "Undo" } });
};

const Top = () => (
  <header className="start-top">
    <NavigationMenu aria-label="Main">
      <NavigationLink href="#invoices" active>Invoices</NavigationLink>
      <NavigationGroup label="Guides">
        <NavigationPage href="#first" title="First invoice" text="From your name to the first payment." />
        <NavigationPage href="#late" title="Late payments" text="What to send, and when to send it." />
      </NavigationGroup>
      <NavigationLink href="#help">Help</NavigationLink>
    </NavigationMenu>
    <div className="start-row">
      <Menu trigger={<Button kind="quiet">Ada Lovelace</Button>}>
        <MenuItem>Your account</MenuItem>
        <MenuItem keys="⌘,">Settings</MenuItem>
        <MenuLine />
        <MenuItem>Sign out</MenuItem>
      </Menu>
      <Avatar name="Ada Lovelace" />
    </div>
  </header>
);

const NewInvoice = () => (
  <Form className="start-sheet" onSubmit={send}>
    <Fieldset legend="New invoice">
      <Field label="Name" name="name" help="As it should appear on the invoice."><Input required defaultValue="Harbour Ltd" /></Field>
      <Field label="City" name="city"><Combobox options={cities} defaultValue={cities[1]} /></Field>
      <Select label="Country" options={countries} defaultValue="pt" />
      <Field label="Days to pay it" name="days"><NumberField defaultValue={30} min={1} /></Field>
      <RadioGroup label="How it goes out" defaultValue="email">
        <Radio value="email" label="By email" />
        <Radio value="post" label="By post" />
      </RadioGroup>
      <Checkbox label="Remind them when it is late" defaultChecked />
      <Collapsible label="More settings">
        <Field label="Your reference" help="It goes in the corner of the invoice."><Input placeholder="PO 2048" /></Field>
      </Collapsible>
    </Fieldset>
    <div className="start-buttons">
      <Button>Save a draft</Button>
      <Button type="submit" kind="primary">Send</Button>
    </div>
  </Form>
);

const Invoices = () => (
  <section className="start-sheet">
    <div className="start-title">
      <h1>Invoices</h1>
      <Tooltip text="New invoice"><IconButton label="New invoice"><Plus /></IconButton></Tooltip>
    </div>
    <Menubar>
      <MenubarItem label="File">
        <MenuItem keys="⌘N">New</MenuItem>
        <MenuItem keys="⌘P">Print</MenuItem>
      </MenubarItem>
      <MenubarItem label="Edit">
        <MenuItem keys="⌘Z">Undo</MenuItem>
        <MenuItem keys="⌘C">Copy</MenuItem>
      </MenubarItem>
    </Menubar>
    <Field label="Search"><Autocomplete items={["Harbour Ltd", "Harbour master", "Tide tables"]} placeholder="Harbour Ltd" /></Field>
    <Toolbar aria-label="Invoices">
      <ToggleGroup aria-label="Which ones" defaultValue={["all"]}>
        <ToolbarButton render={<Toggle />} value="all">All</ToolbarButton>
        <ToolbarButton render={<Toggle />} value="paid">Paid</ToolbarButton>
        <ToolbarButton render={<Toggle />} value="late">Late</ToolbarButton>
      </ToggleGroup>
      <ToolbarLine />
      <ToolbarLink href="#print">Print</ToolbarLink>
    </Toolbar>
    <ContextMenu items={<><MenuItem keys="⌘D">Duplicate</MenuItem><MenuLine /><MenuItem keys="⌘⌫">Delete</MenuItem></>}>
      <div className="start-note">Harbour Ltd, 30 days. Right-click it.</div>
    </ContextMenu>
    <Progress label="Sending your invoices" value={40} />
    <div className="start-row">
      <Drawer trigger={<Button>Filters</Button>} title="Filters">
        <Field label="Sent to" help="A name, or a part of one."><Input placeholder="Anyone" /></Field>
        <Slider label="Amount" defaultValue={[20, 70]} />
      </Drawer>
      <Dialog
        trigger={<Button>Share</Button>}
        title="Share this folder"
        text="They get a link, and can open everything in it."
        buttons={<DialogClose><Button kind="primary">Send the link</Button></DialogClose>}
      >
        <Field label="Email"><Input type="email" placeholder="ada@example.com" /></Field>
      </Dialog>
      <AlertDialog
        trigger={<Button>Delete</Button>}
        title="Delete this invoice?"
        text="It goes for everyone, and it can’t be brought back."
        buttons={<>
          <DialogClose><Button>Keep it</Button></DialogClose>
          <DialogClose><Button kind="primary">Delete</Button></DialogClose>
        </>}
      />
    </div>
  </section>
);

const Questions = () => (
  <section className="start-sheet">
    <h2>Questions</h2>
    <Accordion defaultValue={["late"]}>
      <AccordionItem value="late" title="When is an invoice late?">The day after its due date. We send a reminder that morning.</AccordionItem>
      <AccordionItem value="change" title="Can I change one I’ve sent?">Yes, until it is paid.</AccordionItem>
    </Accordion>
  </section>
);

const Account = () => (
  <section className="start-sheet">
    <h2>Your account</h2>
    <Tabs tabs={plans} />
    <Separator />
    <Field label="Password"><PasswordField defaultValue="tall ship" /></Field>
    <Field label="Code" error="That isn’t the code we sent."><OtpField length={6} defaultValue="420917" /></Field>
    <Switch label="Notifications" defaultChecked />
    <Slider label="Volume" defaultValue={40} />
    <Meter label="Space used" value={64} />
  </section>
);

const Sailing = () => (
  <section className="start-sheet">
    <h2>Sailing</h2>
    <Listbox label="When to go" options={tides} defaultValue="high" />
    <CheckboxGroup label="Tell me about" allValues={["tides", "winds"]} defaultValue={["tides"]}>
      <Checkbox parent label="Everything" />
      <Checkbox value="tides" label="Tides" />
      <Checkbox value="winds" label="Winds" />
    </CheckboxGroup>
    <ScrollArea style={{ height: "5rem" }}>
      The <PreviewCard link={<a href="#tide-tables">tide tables</a>} title="Tide tables" text="High and low water for forty harbours, every day of the year." /> are made each spring. They are for the harbour itself: further in, high water comes later, and the wind can hold it back for an hour. Look at the sky as well.
    </ScrollArea>
    <div className="start-row">
      <Toggle defaultPressed>Pin</Toggle>
      <Popover trigger={<Button>Size</Button>} title="Size of the table" text="In millimetres, as it prints.">
        <Field label="Width"><NumberField defaultValue={148} min={1} /></Field>
      </Popover>
    </div>
  </section>
);

export default { title: "Start", parameters: { layout: "fullscreen" } };
export const AllTogether = () => (
  <Toasts>
    <Top />
    <main className="start">
      <Invoices />
      <Questions />
      <NewInvoice />
      <Account />
      <Sailing />
    </main>
  </Toasts>
);

const harbours = [{ value: "pir", label: "Πειραιάς" }, { value: "raf", label: "Ραφήνα" }, { value: "lav", label: "Λαύριο" }];

/** Every word a part says by itself, some of them only to who can't see its icon, in another language. */
export const InAnotherLanguage = () => (
  <Toasts label="Ειδοποιήσεις" closeLabel="Κλείσιμο">
    <main className="start" lang="el">
      <section className="start-sheet">
        <h1>Νέα κράτηση</h1>
        <Field label="Λιμάνι"><Combobox options={harbours} placeholder="Γράψτε για να βρείτε" triggerLabel="Εμφάνιση όλων" empty="Κανένα λιμάνι με αυτό το όνομα" /></Field>
        <Field label="Πλοίο"><Autocomplete items={["Αστερία", "Μαϊστράλι", "Πούλια"]} empty="Κανένα πλοίο με αυτό το όνομα" /></Field>
        <Field label="Επιβάτες"><NumberField defaultValue={2} min={1} roleDescription="Πεδίο αριθμού" decrementLabel="Μείωση" incrementLabel="Αύξηση" /></Field>
        <Slider label="Ώρα αναχώρησης" defaultValue={[6, 18]} max={24} endLabels={["από", "έως"]} />
        <Field label="Κωδικός πρόσβασης"><PasswordField toggleLabel="Εμφάνιση κωδικού" /></Field>
        <Field label="Κωδικός επιβεβαίωσης"><OtpField length={6} digitLabel={(n, of) => `Ψηφίο ${n} από ${of}`} /></Field>
        <div className="start-buttons">
          <Drawer trigger={<Button>Φίλτρα</Button>} title="Φίλτρα" closeLabel="Κλείσιμο">
            <Field label="Λιμάνι άφιξης"><Input /></Field>
          </Drawer>
          <Button kind="primary" onClick={() => void toast.add({ title: "Η κράτηση έγινε", description: "Θα τη βρείτε στα ταξίδια σας." })}>Κράτηση</Button>
        </div>
      </section>
    </main>
  </Toasts>
);
