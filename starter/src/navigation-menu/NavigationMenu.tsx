import { NavigationMenu as Base } from "@base-ui/react/navigation-menu";
import { classes } from "../classes";
import { Down } from "../icons";
import "./navigation-menu.css";

export type NavigationMenuProps = Base.Root.Props;

/** The pages of a site, in a bar. Give it an `aria-label`: a page can have more than one. */
export const NavigationMenu = ({ children, ...props }: NavigationMenuProps) => (
  <Base.Root {...props}>
    <Base.List className="navigation">{children}</Base.List>
    <Base.Portal>
      <Base.Positioner className="navigation-place" sideOffset={8} collisionPadding={16} align="start">
        <Base.Popup className="navigation-panel"><Base.Viewport /></Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);

export type NavigationLinkProps = Base.Link.Props;

/** A page. `active` is the one that is open. */
export const NavigationLink = (props: NavigationLinkProps) => <Base.Item><Base.Link {...props} className={classes("navigation-link", props.className)} /></Base.Item>;

export type NavigationGroupProps = Base.Item.Props & { label: string; children: React.ReactNode };

/** A few pages under one name, which opens them. */
export const NavigationGroup = ({ label, children, ...props }: NavigationGroupProps) => (
  <Base.Item {...props}>
    <Base.Trigger className="navigation-link">{label}<Down /></Base.Trigger>
    <Base.Content><ul className="navigation-pages">{children}</ul></Base.Content>
  </Base.Item>
);

export type NavigationPageProps = Omit<Base.Link.Props, "title"> & { title: string; text: string };

/** One of them, with a few words about it. */
export const NavigationPage = ({ title, text, ...props }: NavigationPageProps) => (
  <li>
    <Base.Link closeOnClick {...props} className={classes("navigation-page", props.className)}>
      <span className="navigation-page-title">{title}</span>
      <span className="navigation-page-text">{text}</span>
    </Base.Link>
  </li>
);
