import type { Site } from "../parts.ts";
import { Page } from "./Part.tsx";

/** Named as a colour is: a drop of it stands beside its name. */
const COLOUR = /^--(paper|ink|line$|line-strong|track|accent|on-accent|danger|focus|veil|shade)/;
export const Token = ({ css }: { css: string }) => <><i className="chip" style={COLOUR.test(css) ? { background: `var(${css})` } : { visibility: "hidden" }} /><code>{css}</code></>;

export const TokensPage = ({ site }: { site: Site }) => {
  const plain = site.tokens.filter((t) => !t.figma).map((t) => t.css);
  return (
    <Page site={site} at="tokens" title="Tokens" about={<>Change one, and every part that uses it follows. Each is a variable in Figma, by the name beside it, but for {plain.map((css) => <code key={css}>{css}</code>)}: a curve is four numbers, and a variable holds one.</>}>
      <section aria-label="All the tokens">
        <div className="table" data-reach="The table of tokens"><table>
          <thead><tr><th scope="col">In code</th><th scope="col">In Figma</th><th scope="col">Value</th><th scope="col">Parts</th></tr></thead>
          <tbody>{site.tokens.map((t) => (
            <tr key={t.css}><td><Token css={t.css} /></td><td>{t.figma ?? "Only in code"}</td><td><code data-value={t.css.slice(2)}>{t.value}</code></td><td>{t.uses.length === site.parts.length ? "All" : t.uses.length}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </Page>
  );
};
