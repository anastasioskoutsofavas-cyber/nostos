import type { ReactNode } from "react";
import { BASE, BASE_UI, GITHUB, storybook } from "../address.ts";
import { Diamond } from "../live/Diamond.tsx";
import { example } from "../live/shown.ts";
import { pictured, type Shown } from "../live/Stage.tsx";
import { within } from "../live/within.ts";
import type { Drawn, Part, Site } from "../parts.ts";
import { Frame, Index, out } from "./Frame.tsx";
import { Live } from "./Live.tsx";
import { shownOf } from "./pictures.ts";
import { Token } from "./Tokens.tsx";

/** A page beside the list of all the parts. */
export const Page = ({ site, at, title, about, more, children }: { site: Site; at: string; title: string; about: ReactNode; more?: ReactNode; children: ReactNode }) => (
  <Frame at={at}>
    <div className="page grid">
      <main id="content" tabIndex={-1}><header><h1>{title}</h1><p>{about}</p>{more}</header>{children}</main>
      <Index site={site} at={at} />
      {/* It is longer than most windows: it opens where the part is. */}
      <script dangerouslySetInnerHTML={{ __html: '(function(n){var a=n.querySelector("[aria-current]");if(a&&n.scrollHeight>n.clientHeight)n.scrollTop=a.offsetTop-n.clientHeight/2})(document.getElementById("parts"))' }} />
    </div>
  </Frame>
);
export const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section aria-labelledby={id}><h2 id={id}>{title}</h2>{children}</section>;
/** Where a part stands in the system: what it is made of, and what is made of it. */
function Place({ site, part }: { site: Site; part: Part }) {
  const links = (slugs: string[]) => slugs.map((slug, i) => <span key={slug}>{i > 0 && (i === slugs.length - 1 ? " and " : ", ")}<a href={`${BASE}${slug}/`}>{within(site.parts.find((p) => p.slug === slug)!.name)}</a></span>);
  return <p>{{ Atoms: "An atom", Molecules: "A molecule", Organisms: "An organism" }[part.level]}{part.holds.length > 0 && <>, made with {links(part.holds)}</>}.{part.usedIn.length > 0 && <> Used in {links(part.usedIn)}.</>}</p>;
}
const Row = ({ name, children }: { name: ReactNode; children: ReactNode }) => <div><dt>{name}</dt><dd>{children}</dd></div>;

const InFigma = ({ of, picture }: { of: Drawn; picture: Shown["drawn"][number] }) => (
  <article>
    <h3><Diamond />{of.name}</h3>
    <noscript><img src={picture.src} width={picture.width} height={picture.height} loading="lazy" alt={pictured(of.name)} /></noscript>
    <dl className="ruled two">
      {Object.entries(of.looks).map(([axis, all]) => <Row key={axis} name={axis}>{all.join(", ")}</Row>)}
      {of.props.map((p) => <Row key={p.name} name={p.name}>{p.kind === "SLOT" ? "A slot: put anything in it" : `“${p.default}”`}</Row>)}
      {of.ties.map((t, i) => <Row key={i} name={<>{t.what} <span>{t.layer}</span></>}><Token css={t.css} /></Row>)}
    </dl>
  </article>
);

export function PartPage({ site, part }: { site: Site; part: Part }) {
  const shown = shownOf(part), { own, picked } = part.props, live = part.states.filter((s) => s.live), over = part.states.filter((s) => !s.live), some = own.length + picked.length > 0;
  return (
    <Page site={site} at={part.slug} title={part.name} about={<>{part.about}{part.preview && " Base UI calls this one a preview still: how it’s written may change."}</>} more={<Place site={site} part={part} />}>
      <section className="first" aria-labelledby="part"><h2 id="part" className="unseen">The part itself</h2><Live piece="Stage" part={shown} /></section>
      <Section id="states" title="States">
        {live.length > 0 && (
          <ul className="cells">{live.map((s) => (
            <li key={s.id}><p><a href={storybook(s.id)} {...out}>{s.says}</a></p><div style={s.width ? { width: `min(${s.width}, 100%)` } : undefined}><Live piece="State" of={`${s.file}/${s.export}`} /></div></li>
          ))}</ul>
        )}
        {over.length > 0 && <p>In the Storybook, where they can open over the page: {over.map((s, i) => <span key={s.id}>{i > 0 && ", "}<a href={storybook(s.id)} {...out}>{s.says.toLowerCase()}</a></span>)}.</p>}
      </Section>
      <Section id="code" title="In code">
        <noscript><pre>{example.use(part.slug).code}</pre></noscript>
        {some && (
          <dl className="ruled two">
            {own.map((p) => <Row key={p.name} name={<code>{p.name}{p.optional && "?"}</code>}><code>{p.type}{p.default && ` = ${p.default}`}</code></Row>)}
            {picked.map((name) => <Row key={name} name={<code>{name}?</code>}>as Base UI has it</Row>)}
          </dl>
        )}
        <p>{some ? "Anything else" : "All you give it"} goes on to <a href={`${BASE_UI}/react/components/${part.slug}`} {...out}>Base UI’s {within(part.name)}</a>.</p>
      </Section>
      <Section id="figma" title="In Figma">{part.drawn.map((d, i) => <InFigma key={d.key} of={d} picture={shown.drawn[i]} />)}</Section>
      <Section id="files" title="Files"><ul className="ruled">{part.files.map((f) => <li key={f}><a href={`${GITHUB}/blob/main/starter/src/${f}`} {...out}><code>src/{f}</code></a></li>)}</ul></Section>
    </Page>
  );
}
