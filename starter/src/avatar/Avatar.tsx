import { Avatar as Base } from "@base-ui/react/avatar";
import { classes } from "../classes";
import "./avatar.css";

export type AvatarProps = Base.Root.Props & { name: string; src?: string };

/** Someone's picture. Their letters stand in for it until it is there, or where there is none. Beside their name, `aria-hidden`. */
export const Avatar = ({ name, src, ...props }: AvatarProps) => (
  <Base.Root {...props} className={classes("avatar", props.className)}>
    <Base.Image className="avatar-picture" src={src} alt={name} />
    <Base.Fallback className="avatar-letters" role="img" aria-label={name}>{letters(name)}</Base.Fallback>
  </Base.Root>
);

/** The first letter of their first name, and of their last. */
const letters = (name: string) => {
  const names = name.split(/\s+/).filter(Boolean);
  return [names[0], names.slice(1).at(-1)].map((n) => [...(n ?? "")][0] ?? "").join("").toLocaleUpperCase();
};
