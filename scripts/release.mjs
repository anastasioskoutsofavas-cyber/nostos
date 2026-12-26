// node scripts/release.mjs <new folder> : the three downloads of a release, each a folder and its zip. The starter has all
// in it: the code, the skill where an agent looks for it, the plugin ready built, and a kit to draw at once.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.argv[2]) throw new Error("Give it a new folder: node scripts/release.mjs release");
const out = resolve(process.argv[2]);
if (existsSync(out)) throw new Error(`${out} is there already. Give it a new folder.`);
const { name } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const skill = readdirSync(join(root, "skills"), { withFileTypes: true }).find((d) => d.isDirectory()).name;
if (!existsSync(join(root, "plugin/dist/code.js"))) throw new Error("The plugin isn't built. Run: npm run build");

/** Copies what someone needs, not what only this repository's tests do. */
const put = (from, to) => cpSync(join(root, from), join(out, to), { recursive: true, filter: (f) => !/(^|\/)(test|node_modules|storybook-static|\.DS_Store)(\/|$)/.test(relative(join(root, from), f)) });
const putPlugin = (to) => ["manifest.json", "ui.html", "dist/code.js", "README.md", "LICENSE"].forEach((f) => put(`plugin/${f}`, `${to}/${f}`));

mkdirSync(out, { recursive: true });
put(`skills/${skill}`, skill);
putPlugin(`${name}-plugin`);

const starter = `${name}-starter`;
put("starter", starter);
// What its README says of the repository isn't so in the download.
const readme = join(out, starter, "README.md");
writeFileSync(readme, readFileSync(readme, "utf8").replace(/<!-- in the repository -->[\s\S]*?<!-- in both -->\n+/, ""));
put(`skills/${skill}`, `${starter}/.claude/skills/${skill}`);
putPlugin(`${starter}/figma/plugin`);
put("LICENSE", `${starter}/LICENSE`);
const own = JSON.parse(readFileSync(join(out, starter, "package.json"), "utf8"));
writeFileSync(join(out, starter, "package.json"), `${JSON.stringify({ ...own, scripts: { ...own.scripts, kit: `node .claude/skills/${skill}/scripts/generate.mjs figma/settings.mjs` } }, null, 2)}\n`);

for (const folder of [skill, `${name}-plugin`, starter]) {
  execFileSync("zip", ["-q", "-r", "-X", `${folder}.zip`, folder], { cwd: out });
  console.log(`${folder}.zip: ${Math.round(statSync(join(out, `${folder}.zip`)).size / 1024)} KB`);
}
