// Builds the website into website/dist: its pages, their script and style, the pictures, the fonts, and the starter's Storybook beside them.
//   node website/build.ts
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build, type InlineConfig, type Rollup } from "vite";
import { BASE } from "./address.ts";
import { read } from "./parts.ts";
import type { Drawn, Files } from "./pages/site.tsx";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const starter = here("../starter"), dist = here("dist"), drawing = here("../node_modules/.website");
if (!existsSync(`${starter}/storybook-static/index.json`)) throw new Error("The starter's Storybook isn't built, and the website shows it. Run: npm run build");
process.env.NODE_ENV = "production";

/** A look that an older version worked out isn't put on: the version is what looks are worked out by. */
const version = createHash("sha256").update([...["look", "fonts"].map((f) => here(`live/${f}.ts`)), ...["ink", "paper", "soft"].map((f) => `${starter}/looks/${f}.css`)].map((f) => readFileSync(f, "utf8")).join("\n")).digest("hex").slice(0, 8);

const shared: InlineConfig = {
  root: here("."), base: BASE, configFile: false, publicDir: false, logLevel: "warn",
  define: { __VERSION__: JSON.stringify(version), "process.env.NODE_ENV": '"production"' },
  oxc: { jsx: { runtime: "automatic", development: false } },
  resolve: {
    // One copy of React and of Base UI: the starter's. What its examples ask of the Storybook's tests isn't there for a visitor.
    alias: [
      { find: "storybook/test", replacement: here("live/no-test.ts") },
      { find: /^(react|react-dom|@base-ui\/react)(\/.*)?$/, replacement: `${starter}/node_modules/$1$2` },
    ],
  },
};
/** "use client" is for a server that isn't here. */
const quiet: Rollup.RollupOptions = { onwarn: (warning, warn) => { if (warning.code !== "MODULE_LEVEL_DIRECTIVE") warn(warning); } };
const outputOf = (made: Awaited<ReturnType<typeof build>>) => (made as Rollup.RollupOutput).output;

/** What the first script brings along: a piece that needs it too has no need to ask for it ahead. */
const THERE = /assets\/(start|shared|rolldown-runtime)-/;
const script = outputOf(await build({ ...shared, build: { outDir: dist, emptyOutDir: true, target: "es2023", cssCodeSplit: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 300, modulePreload: { polyfill: false, resolveDependencies: (_, needed) => needed.filter((file) => !THERE.test(file)) }, rollupOptions: { ...quiet, input: here("live/start.ts"), output: { codeSplitting: { groups: [{ name: "shared", test: /base-ui|floating-ui|use-sync-external-store|jsx-runtime/, minShareCount: 8 }] } } } } }));
await build({ ...shared, ssr: { noExternal: true }, build: { outDir: drawing, emptyOutDir: true, ssr: here("pages/site.tsx"), ssrEmitAssets: true, assetsInlineLimit: 0, target: "es2023", rollupOptions: quiet } });

const named = (test: RegExp) => { const all = script.filter((f) => test.test(f.fileName)); if (all.length !== 1) throw new Error(`${all.length} files are named ${test}`); return BASE + all[0].fileName; };
const files: Files = { script: BASE + script.find((f) => f.type === "chunk" && f.isEntry)!.fileName, style: named(/\.css$/), font: named(/inter[^/]*\.woff2$/), version };
const { render } = (await import(pathToFileURL(`${drawing}/site.js`).href)) as { render: (site: ReturnType<typeof read>, files: Files) => Promise<Drawn[]> };
const pages = await render(read(), files);
for (const { file, html } of pages) { mkdirSync(dirname(`${dist}/${file}`), { recursive: true }); writeFileSync(`${dist}/${file}`, html); }

// The pictures the pages name, under the names the drawing gave them; the script needs none of them.
for (const file of readdirSync(`${drawing}/assets`)) if (/\.(webp|png|mp4)$/.test(file)) cpSync(`${drawing}/assets/${file}`, `${dist}/assets/${file}`);
for (const icon of ["icon.svg", "icon.png"]) cpSync(here(`pictures/${icon}`), `${dist}/${icon}`);
cpSync(here("fonts"), `${dist}/fonts`, { recursive: true });
cpSync(`${starter}/storybook-static`, `${dist}/storybook`, { recursive: true });
console.log(`${pages.length} pages in website/dist. To see them: npm run website`);
