// Every page of the website, drawn when it is built. None of this is sent to the browser as script.
import type { ComponentType, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BASE, ORIGIN } from "../address.ts";
import { load, type Name } from "../live/pieces.ts";
import { example, state } from "../live/shown.ts";
import type { Site } from "../parts.ts";
import share from "../pictures/share.png";
import { headScript } from "./head.ts";
import { Home } from "./Home.tsx";
import { Drawing } from "./Live.tsx";
import { Page, PartPage } from "./Part.tsx";
import { TokensPage } from "./Tokens.tsx";

/** The files the first script and the look of a page are in, as the build named them. */
export type Files = { script: string; style: string; font: string; version: string };
export type Drawn = { file: string; html: string };

/** A page without an address of its own is shown at any that has nothing: it isn't to be found by searching. */
const Document = ({ path, title, about, files, children }: { path?: string; title: string; about: string; files: Files; children: ReactNode }) => (
  <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{title}</title>
      <meta name="description" content={about} />
      {path === undefined ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={ORIGIN + BASE + path} />}
      <link rel="icon" href={`${BASE}icon.svg`} type="image/svg+xml" />
      <link rel="icon" href={`${BASE}icon.png`} type="image/png" sizes="180x180" />
      <link rel="apple-touch-icon" href={`${BASE}icon.png`} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Nostos" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={about} />
      {path !== undefined && <meta property="og:url" content={ORIGIN + BASE + path} />}
      <meta property="og:image" content={ORIGIN + share} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content="Nostos: one design system, in code and in Figma" />
      <meta name="twitter:card" content="summary_large_image" />
      <link rel="preload" href={files.font} as="font" type="font/woff2" crossOrigin="" />
      <link rel="stylesheet" href={files.style} />
      <script dangerouslySetInnerHTML={{ __html: headScript(files.version) }} />
      <script type="module" src={files.script} />
    </head>
    <body>{children}</body>
  </html>
);

export async function render(site: Site, files: Files): Promise<Drawn[]> {
  const names = Object.keys(load) as Name[], pieces = Object.fromEntries(await Promise.all(names.map(async (name) => [name, (await load[name]()).default]))) as Record<Name, ComponentType<never>>;
  // All of it is loaded first: what the server draws has nothing left to wait for.
  await Promise.all([...site.parts.map((p) => example.ask(p.slug)), ...site.parts.flatMap((p) => p.states.filter((s) => s.live).map((s) => state.ask(`${s.file}/${s.export}`)))]);
  const page = (path: string | undefined, title: string, about: string, body: ReactNode): Drawn => ({
    file: path === undefined ? "404.html" : `${path}index.html`, html: `<!doctype html>${renderToStaticMarkup(<Drawing value={{ pieces, count: 0 }}><Document path={path} title={title} about={about} files={files}>{body}</Document></Drawing>)}\n`,
  });
  return [
    page("", "Nostos: one design system, in code and in Figma", `All ${site.numbers.parts} elements of Base UI, as plain React parts and as real Figma components. Change either one, and take it to the other. Free and open source.`, <Home site={site} />),
    ...site.parts.map((p) => page(`${p.slug}/`, `${p.name} | Nostos`, `${p.about} As a plain React part on Base UI, and as a real Figma component.`, <PartPage site={site} part={p} />)),
    page("tokens/", "Tokens | Nostos", `The ${site.tokens.length} tokens every part of Nostos is made of, in code and as variables in Figma.`, <TokensPage site={site} />),
    page(undefined, "There is nothing here | Nostos", "No page of Nostos has this address.", <Page site={site} at="404" title="There is nothing here" about={<>No page has this address. Every part is in the list, and <a href={BASE}>the first page</a> shows them all at work.</>}>{null}</Page>),
  ];
}
