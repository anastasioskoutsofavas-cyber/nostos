import type { ReactNode } from "react";
import { BASE_UI, GITHUB, storybook } from "../address.ts";
import { Diamond } from "../live/Diamond.tsx";
import type { Drawn, Part, Site } from "../parts.ts";
import { Frame, Index, out } from "./Frame.tsx";
import { Live } from "./Live.tsx";
import { shownOf } from "./pictures.ts";
import { Token } from "./Tokens.tsx";

/** A page beside the list of all the parts. */
export const Page = ({ site, at, title, about, children }: { site: Site; at: string; title: string; about: ReactNode; children: ReactNode }) => (
  <Frame at={at}>
    <div className="page grid">
      <main id="content" tabIndex={-1}><header><h1>{title}</h1><p>{about}</p></header>{children}</main>
      <Index groups={site.groups} at={at} />
    </div>
  </Frame>
);
const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section aria-labelledby={id}><h2 id={id}>{title}</h2>{children}</section>;
const Row = ({ name, children }: { name: ReactNode; children: ReactNode }) => <div><dt>{name}</dt><dd>{children}</dd></div>;

const InFigma = ({ of }: { of: Drawn }) => (
  <article>
    <h3><Diamond />{of.name}</h3>
    <dl className="ruled two">
      {Object.entries(of.looks).map(([axis, all]) => <Row key={axis} name={axis}>{all.join(", ")}</Row>)}
      {of.props.map((p) => <Row key={p.name} name={p.name}>{p.kind === "SLOT" ? "A slot: put anything in it" : `“${p.default}”`}</Row>)}
      {of.ties.map((t, i) => <Row key={i} name={<>{t.what} <span>{t.layer}</span></>}><Token css={t.css} /></Row>)}
    </dl>
  </article>
);

export function PartPage({ site, part }: { site: Site; part: Part }) {
  const { own, picked } = part.props, live = part.states.filter((s) => s.live), over = part.states.filter((s) => !s.live), some = own.length + picked.length > 0;
  return (
    <Page site={site} at={part.slug} title={part.name} about={<>{part.about}{part.preview && " Base UI calls this one a preview still: how it’s written may change."}</>}>
      <section className="first" aria-labelledby="part"><h2 id="part" className="unseen">The part itself</h2><Live piece="Stage" part={shownOf(part)} /></section>
      <Section id="states" title="States">
        {live.length > 0 && (
          <ul className="cells">{live.map((s) => (
            <li key={s.id}><p><a href={storybook(s.id)} {...out}>{s.says}</a></p><div style={s.width ? { width: `min(${s.width}, 100%)` } : undefined}><Live piece="State" of={`${s.file}/${s.export}`} /></div></li>
          ))}</ul>
        )}
        {over.length > 0 && <p>In the Storybook, where they can open over the page: {over.map((s, i) => <span key={s.id}>{i > 0 && ", "}<a href={storybook(s.id)} {...out}>{s.says.toLowerCase()}</a></span>)}.</p>}
      </Section>
      <Section id="code" title="In code">
        {some && (
          <dl className="ruled two">
            {own.map((p) => <Row key={p.name} name={<code>{p.name}{p.optional && "?"}</code>}><code>{p.type}{p.default && ` = ${p.default}`}</code></Row>)}
            {picked.map((name) => <Row key={name} name={<code>{name}?</code>}>as Base UI has it</Row>)}
          </dl>
        )}
        <p>{some ? "Anything else" : "All you give it"} goes on to <a href={`${BASE_UI}/react/components/${part.slug}`} {...out}>Base UI’s {part.name.toLowerCase().replace("otp", "OTP")}</a>.</p>
      </Section>
      <Section id="figma" title="In Figma">{part.drawn.map((d) => <InFigma key={d.key} of={d} />)}</Section>
      <Section id="files" title="Files"><ul className="ruled">{part.files.map((f) => <li key={f}><a href={`${GITHUB}/blob/main/starter/src/${f}`} {...out}><code>src/{f}</code></a></li>)}</ul></Section>
    </Page>
  );
}
