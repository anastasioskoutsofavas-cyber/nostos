// Takes the changes someone made in Figma back to the code: node from-figma.mjs <settings.mjs> <changes.json>, the file
// the plugin's window saved, or its text. Alone it measures the code as it is and says what would change where, and writes
// nothing. With --write it writes the lines it said. With --measure it measures the code again and says what arrived.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { compare, judge, readList } from "./changes.mjs";
import { factsOf, namesIn, withLooks } from "./facts.mjs";
import { generate, isRun, settingsFrom, sourceOf } from "./generate.mjs";
import { changeSaid, forBoth, inALine, isMany, isOwn, NEW_LOOK, ownName, quoted, same, themeOf, toldOf, withIt, wordFor } from "./held.mjs";
import { lookName } from "./kit-format.mjs";
import { planTokens, written } from "./write-token.mjs";

/** @typedef {import("./changes.mjs").Judged} Judged */
/** @typedef {import("./changes.mjs").List} List */
/** @typedef {import("./generate.mjs").Settings} Settings */
/** @typedef {import("./held.mjs").Held} Held */
/** @typedef {import("./kit-format.mjs").Kit} Kit */
/** @typedef {ReturnType<typeof planTokens>} Plan */

/** How the code calls things, and what it says of values. @param {Kit[]} kits the newest first @param {List["changes"]} [changes] with the looks someone made */
function wordsOf(kits, changes = []) {
  const old = [...kits].reverse();
  const tokens = new Map(old.flatMap((k) => k.variables.map((v) => [v.key, v])));
  const styles = new Map(old.flatMap((k) => k.textStyles.map((s) => [s.key, s.name])));
  const known = new Map(old.flatMap((k) => [...factsOf(k)]));
  const facts = withLooks(known, changes, quoted);
  const namesOf = namesIn(facts);
  const themes = kits.some((k) => k.themes.length > 1);
  const collection = (/** @type {string} */ key) => /^(?:own\/)?(Colour light|Colour dark|Size and type)\//.exec(key)?.[1] ?? "";
  /** What the code has of what a key leads to: a layer that is gone was in something. @param {string} key */
  const near = (key) => {
    for (let at = key.length; at > 0; at = key.lastIndexOf("/", at - 1)) if (facts.has(key.slice(0, at))) return key.slice(0, at);
  };
  return {
    /** What a thing is in every theme and look alike. @param {string} key */
    alike(key) {
      if (collection(key)) return key.replace(/^(own\/)?Colour (light|dark)\//, "$1Colour/");
      const it = near(key);
      return it === undefined ? key : `${facts.get(it)?.alike}${key.slice(it.length).replaceAll("/", "\n")}`;
    },
    /** Whether it is a token's value, which has a line of its own to write or is to get one. @param {string} key */
    isToken: (key) => tokens.has(key) || Boolean(collection(key)),
    /** @param {string[]} keys */
    name(keys) {
      const [key] = keys;
      const token = tokens.get(key);
      if (token) return token.css ?? token.name;
      if (isOwn(key)) return quoted(ownName(key));
      const of = collection(key);
      if (of) return `${quoted(key.slice(of.length + 1))} in ${quoted(of)}`;
      const its = keys.flatMap((k) => near(k) ?? []);
      return its.length ? `${namesOf(its)}${its[0] === key ? "" : `, ${quoted(key.slice(its[0].length + 1))}`}` : quoted(key);
    },
    /** @param {Held | undefined} v @param {string} [field] @param {string} [key] what it is of @returns {string} */
    value: (v, field = "", key = "") => (v === undefined ? "nothing" : toldOf(field, v, (k) => tokens.get(k)?.css ?? styles.get(k) ?? (known.get(k)?.at ? k : undefined), themeOf(key))),
    /** Which theme it is of, where only one of two is meant, or on which screens. @param {string[]} keys */
    where(keys) {
      const [first, other] = new Set(keys.map(collection));
      const theme = themes && !other && { "Colour light": " in the light theme", "Colour dark": " in the dark theme" }[first];
      const wide = keys.map((k) => /@(\d+)$/.exec(k)?.[1]);
      return `${theme || ""}${wide.every(Boolean) ? ` on screens from ${wide[0]} px wide` : ""}`;
    },
  };
}

/** @typedef {{ key: string, field: string, is?: string, was?: Held, now?: Held, code?: Held, along?: Record<string, Held> }} Of */
/** What both themes, or several looks, have alike is one. @template {Of} T @param {T[]} all @param {ReturnType<typeof wordsOf>} words @returns {(T & { keys: string[] })[]} */
function together(all, { alike }) {
  /** @type {Map<string, T & { keys: string[] }>} */
  const once = new Map();
  for (const it of all) {
    const { key, field, is, was, now, code, along = {} } = it;
    const both = (/** @type {string} */ f, /** @type {Held | undefined} */ v) => (v === undefined ? [] : forBoth(f, v, themeOf(key)));
    // Two looks that someone made of the same one are two.
    const id = JSON.stringify([field === NEW_LOOK ? both(field, key) : alike(key), field, is, [was, now, code].map((v) => both(field, v)), Object.entries(along).map(([f, v]) => [f, both(f, v)])]);
    const known = once.get(id);
    if (known) known.keys.push(key);
    else once.set(id, { ...it, keys: [key] });
  }
  return [...once.values()];
}

/** How a value of a thing is said, in the theme that thing is in. @param {ReturnType<typeof wordsOf>} words @param {Of} it @returns {(field: string, v: Held) => string} */
const valueIn = (words, { key }) => (field, v) => words.value(v, field, key);

/** @param {string} heading @param {string[]} lines */
const part = (heading, lines) => (lines.length ? [`${heading}\n${lines.map((l) => `- ${l}`).join("\n")}`] : []);
/** @param {number} n @param {number} of @param {string} there */
const count = (n, of, there) => {
  if (n === of) return `${n === 1 ? "The change is" : n === 2 ? "Both changes are" : `All ${n} changes are`} ${there}.`;
  if (!n) return of === 1 ? `The change isn't ${there} yet.` : `${of === 2 ? "Neither change is" : `None of the ${of} changes is`} ${there} yet.`;
  return `${n} of ${of} changes ${n === 1 ? "is" : "are"} ${there}.`;
};
const stay = (/** @type {List} */ list) => part("Only Figma has these:", list.stays.map((s) => quoted(s, 200)));

/** The lines a plan writes. @param {Kit} kit @param {Plan} plan @param {string} [to] */
const linesOf = (kit, { writes }, to = "goes") => {
  const { name, where } = wordsOf([kit]);
  return writes.map((w) => `${name(w.keys)} ${to === "goes" ? `goes from ${inALine(w.from)} to` : to} ${w.to}${where(w.keys)}, in ${w.file}:${w.line}`);
};
/** What a plan leaves to a person or an agent, and why. @param {List} list @param {Kit} kit @param {Plan} plan */
const leftOf = (list, kit, { left }) => {
  const words = wordsOf([kit]);
  const judged = new Map(judge(list, kit).flatMap((j) => (words.isToken(j.key) ? [[j.key, j]] : [])));
  return left.map(({ keys, why }) => {
    const it = judged.get(keys[0]);
    return `${words.name(keys)} should go from ${words.value(it?.code)} to ${words.value(it?.now)}${words.where(keys)}: ${inALine(why, 400)}`;
  });
};
/** The tokens someone made, each with how the code could write it, and what it doesn't say. @param {Kit} kit @param {Plan} plan */
const newOnes = (kit, { made }) => {
  const { name, value, where } = wordsOf([kit]);
  return made.map(({ keys, now, css, text, inside, beside }) => {
    const on = where(keys);
    const other = { " in the light theme": "dark", " in the dark theme": "light" }[on];
    const is = `is ${value(now)} in Figma`;
    const asks = [...(css ? [] : ["Ask what to call it"]), ...(other && made.every((m) => m.keys === keys || name(m.keys) !== name(keys)) ? [`Ask what it is in the ${other} theme`] : [])];
    return [`${name(keys)} ${css ? `as ${css}${text ? `: ${text}${inside ? `, a colour only inside ${inside}` : ""}` : `, which ${is}`}` : is}${on}${beside && css ? `, beside ${beside}` : ""}`, ...asks].join(". ");
  });
};
/**
 * What in the other looks has what a change goes away from: who changed one look may have meant those too. Those are its other
 * theme, and the ones that go by it, as a hover does by what is at rest. One that was changed for a state is meant alone.
 * @param {List} list @param {Kit} kit @returns {(it: { keys: string[], field: string }) => string[]}
 */
function othersIn(list, kit) {
  const facts = factsOf(kit);
  const said = new Set(list.changes.flatMap(({ keys, field }) => keys.map((k) => `${k}\n${field}`)));
  const has = (/** @type {string} */ key, /** @type {string} */ field) => {
    const v = field === "layer" ? "there" : facts.get(key)?.holds[field];
    return v === undefined ? undefined : forBoth(field, v, themeOf(key));
  };
  return ({ keys, field }) => {
    const its = keys.flatMap((k) => facts.get(k) ?? []);
    const was = has(keys[0], field);
    if (!its[0]?.at || was === undefined) return [];
    const first = its[0].at.part.variants[0].look;
    const goesBy = (/** @type {import("./kit-format.mjs").Look} */ look) => its.some(({ at }) => Object.entries(at?.look ?? {}).every(([p, v]) => p === "Theme" || v === look[p] || v === first[p]));
    return [...facts].flatMap(([k, { alike, at }]) => (alike === its[0].alike && at && !said.has(`${k}\n${field}`) && goesBy(at.look) && same(has(k, field) ?? null, was) ? [k] : []));
  };
}
/** What is still to be written by hand: new tokens, and what is in the parts themselves. @param {List} list @param {Kit} kit @param {Plan} plan @param {boolean} [asks] whether there is still something to ask */
const byHand = (list, kit, plan, asks = true) => {
  const words = wordsOf([kit], list.changes);
  const others = asks ? othersIn(list, kit) : () => [];
  const ask = (/** @type {Of & { keys: string[] }} */ j) => {
    const more = others(j);
    const [some, have] = more.length === 1 ? ["1 other look", "has"] : [`${more.length} other looks`, "have"];
    if (!more.length) return "";
    if (j.field === "layer") return `. ${some} still ${have} it: ask whether it should go there too`;
    return `. ${some} ${have} ${words.value(j.code ?? j.was, j.field, j.key)} there too: ask whether all of ${words.name([...j.keys, ...more])} should change`;
  };
  const open = judge(list, kit).filter((j) => j.is === "open" && !words.isToken(j.key));
  return [
    ...part("These are new tokens, to be written by hand:", newOnes(kit, plan)),
    ...part("These are in the parts themselves, to be written there by hand:", together(open, words).map((j) => `${words.name(j.keys)}${changeSaid({ ...j, was: j.code ?? j.was }, valueIn(words, j))}${ask(j)}`)),
  ];
};

/**
 * What the changes come to in this code. The plan is of those of its tokens that are still open.
 * @param {List} list @param {Kit} kit the code as it is @param {Plan} plan
 */
export function sayChanges(list, kit, plan) {
  const words = wordsOf([kit], list.changes);
  const judged = together(judge(list, kit), words);
  const are = (/** @type {Judged["is"]} */ is) => judged.filter((j) => j.is === is);
  const there = are("there");
  if (!judged.length) return ["Nothing was changed in Figma that the code has a place for.", ...stay(list)].join("\n\n");
  if (there.length === judged.length) return [count(there.length, judged.length, "in the code already"), ...stay(list)].join("\n\n");
  const [lines, own] = [linesOf(kit, plan), byHand(list, kit, plan)];
  const next = lines.length ? `Once they say yes, run this again with --write${own.length ? ", and write the others by hand" : ""}.`
    : own.length ? "Once they say yes, write them by hand and run this again with --measure."
    : "Once they have said what each should be, write it by hand and run this again with --measure.";
  return [
    `${judged.length} change${judged.length === 1 ? " was" : "s were"} made in Figma.`,
    ...part("These can be written as they are:", lines),
    ...own,
    ...part("These need a decision, or have to be written by hand:", leftOf(list, kit, plan)),
    ...part("The code changed these too since the file was drawn. Ask which value each should have:", are("both").map((j) => `${thing(words, j)} was ${words.value(j.was, j.field, j.key)} when the file was drawn. It is ${words.value(j.code, j.field, j.key)} in the code now${words.where(j.keys)}, and ${inFull(words, j)} in Figma`)),
    ...part("The code no longer has these:", are("lost").map((j) => `${words.name(j.keys)}${words.isToken(j.key) ? "" : `: ${j.field === NEW_LOOK ? "the look it was made from" : quoted(wordFor(j.field))}`}`)),
    ...part("In the code already:", there.map((j) => (j.field === "layer" ? `${words.name(j.keys)} was deleted` : j.field === NEW_LOOK ? `${words.name(j.keys)} is there` : `${thing(words, j)} is ${inFull(words, j)}${words.where(j.keys)}`))),
    ...stay(list),
    `Nothing is written yet. Show the person these lines. ${next}`,
  ].join("\n\n");
}

/** A thing by its name, and what of it is meant. @param {ReturnType<typeof wordsOf>} words @param {Of & { keys: string[] }} it */
const thing = (words, { keys, field }) => `${words.name(keys)}${field && field !== "layer" ? `: ${wordFor(field)}` : ""}`;
/** A new value with what came with it. @param {ReturnType<typeof wordsOf>} words @param {Of} it */
const inFull = (words, it) => `${words.value(it.now, it.field, it.key)}${withIt(it.along ?? {}, valueIn(words, it))}`;

/** What became of the changes, once the code was written. @param {List} list @param {Kit} before @param {Kit} after */
export function sayMeasured(list, before, after) {
  const { arrived, waiting, also } = compare(list, before, after);
  const words = wordsOf([after, before], list.changes);
  const [is, not] = [together(arrived, words), together(waiting, words)];
  const others = together(also, words).map((c) => {
    const [it, on] = [thing(words, c), words.where(c.keys)];
    const [was, now] = [c.was, c.now].map((v) => words.value(v, c.field, c.key));
    const many = isMany(wordFor(c.field));
    if (c.field === "layer") return `${it} is ${c.now === undefined ? "gone" : "new"}`;
    if (c.now === undefined) return `${it} ${many ? "are" : "is"} gone${on}. It was ${was}`;
    return c.was === undefined ? `${it} ${many ? "are" : "is"} new${on}: ${now}` : `${it} ${many ? "go" : "goes"} from ${was} to ${now}${on}`;
  });
  return [
    is.length + not.length ? count(is.length, is.length + not.length, "in the code") : "Nothing was changed in Figma that the code has a place for.",
    ...part("Not in the code yet:", not.map((j) => (j.is === "lost" ? `${words.name(j.keys)}: the code has no such thing` : j.field === NEW_LOOK ? `${words.name(j.keys)} isn't there` : isOwn(j.key) && j.is === "open" ? `${words.name(j.keys)} isn't there${words.where(j.keys)}, and should be ${inFull(words, j)}` : j.field === "layer" ? `${words.name(j.keys)} is still there, and should be deleted` : `${thing(words, j)} ${isMany(wordFor(j.field)) ? "are" : "is"} ${words.value(j.code, j.field, j.key)}${words.where(j.keys)}, and should be ${inFull(words, j)}`))),
    ...part("Also changed, though nobody asked for it in Figma:", others).map((s) => `${s}\nSome may follow from the changes, such as a size worked out from another. Say each to the person.`),
  ].join("\n\n");
}

/**
 * Where the code as it was is kept, with its pictures, from the first run to the last: in the computer's own folder for
 * what is soon thrown away, for this project alone.
 * @param {Settings} settings
 */
const asideFor = ({ project, folder }) => join(tmpdir(), `figma-design-system-${process.getuid?.() ?? "me"}`, createHash("sha256").update(`${project}\n${resolve(folder)}`).digest("hex").slice(0, 16));
/** A folder that only this person can look into. @param {string} folder */
function ownFolder(folder) {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const me = process.getuid?.();
  const others = [dirname(folder), folder].find((it) => me !== undefined && lstatSync(it).uid !== me);
  if (others) throw new Error(`${others} belongs to someone else on this computer, so nothing is kept there.`);
}

/** @param {string} aside @returns {{ list: string, kit: Kit } | undefined} the code as it was, and the changes it was measured for */
function keptIn(aside) {
  try {
    return JSON.parse(readFileSync(join(aside, "before.json"), "utf8"));
  } catch {
    // Never run, or thrown away by the computer since.
  }
}

/** What the stylesheets in the source say. @param {Settings} settings @param {string[]} files @returns {Map<string, string>} */
const sheetsIn = ({ folder }, files) => new Map(files.filter((f) => /\.(css|scss|less|pcss)$/.test(f) && existsSync(join(folder, f))).map((f) => [f, readFileSync(join(folder, f), "utf8")]));

/** What of the changes is still open, as lines of the code. @param {List} list @param {Kit} kit @param {Settings} settings @param {Map<string, string>} sheets @returns {Plan} */
function planOf(list, kit, settings, sheets) {
  const words = wordsOf([kit]);
  const open = judge(list, kit).filter((j) => j.is === "open" && words.isToken(j.key));
  if (!settings.tokens) return planTokens(open, kit, sheets);
  const left = open.filter((j) => !isOwn(j.key));
  return { ...planTokens(open.filter((j) => isOwn(j.key)), kit, sheets), left: together(left, words).map(({ keys }) => ({ keys, why: '"tokens" in the settings reads these from somewhere else than the page, so that is where to write it.' })) };
}

/**
 * @param {Settings} settings @param {string} text what the plugin's window saved or copied
 * @param {"write" | "measure"} [what] nothing: only say
 * @param {string} [aside] a folder for what is kept from one run to the next
 * @param {(line: string) => void} [tell] told what it is at, since measuring takes a while
 * @returns {Promise<string>} what there is to say
 */
export async function fromFigma(settings, text, what, aside = asideFor(settings), tell) {
  const list = readList(text, settings.project);
  const asked = JSON.stringify(list);
  const kept = keptIn(aside);
  if (what && kept?.list !== asked) throw new Error(`Run this without --${what} first: it says what would change, for the person to say yes to, and keeps the code as it is now to measure by.`);

  if (what === "write") {
    const { commit, files, waits, changed } = sourceOf(settings);
    if (changed) throw new Error(`The code has changes that aren't in a commit, and nothing is written over those:\n${changed}\nCommit them, then run this without --write once more.`);
    if (waits.length) throw new Error(waits.join("\n"));
    if (commit !== kept?.kit.commit) throw new Error("The code has another commit since this was said. Run this without --write once more, and show the person what it says.");
    const sheets = sheetsIn(settings, files);
    const plan = planOf(list, kept.kit, settings, sheets);
    if (!plan.writes.length) throw new Error("There is nothing here that can be written without a person. Run this without --write to see what there is to ask.");
    for (const [file, css] of sheets) {
      const its = plan.writes.filter((w) => w.file === file);
      if (its.length) writeFileSync(join(settings.folder, file), written(css, its));
    }
    return [
      ...part("Written in the code:", linesOf(kept.kit, plan, "is now")),
      ...byHand(list, kept.kit, plan, false),
      ...part("Still to be written by hand, once the person has said what they mean:", leftOf(list, kept.kit, plan)),
      `${/^https?:/.test(settings.storybook) ? "Once the Storybook shows it," : `Build the Storybook (${settings.build ?? "npm run build"}), then`} run this again with --measure.`,
    ].join("\n\n");
  }

  const made = await generate(settings, { check: true, tell });
  if (what === "measure") {
    const page = pageOf(aside, /** @type {Kit} */ (kept?.kit), made);
    const looks = page && `${page.looks === 1 ? "One look is" : `${page.looks} looks are`} drawn otherwise than before. See ${page.looks === 1 ? "it" : "them"} side by side: ${page.file}`;
    const { waiting } = compare(list, /** @type {Kit} */ (kept?.kit), made.kit);
    const after = waiting.length ? "What isn't in the code yet stays in the plugin's list, until it is in the code or is set back in Figma." : "The plugin then has nothing of theirs left to bring back.";
    return [sayMeasured(list, /** @type {Kit} */ (kept?.kit), made.kit), looks || "Every look is drawn as before.", `When this is what the person meant: commit it, make the kit, and draw it in the same file. ${after}`].join("\n\n");
  }
  // While it is being written, the code as it was is what to measure by. One that is in a commit is as it is.
  if (kept?.list !== asked || made.kit.commit) {
    ownFolder(aside);
    for (const [name, picture] of made.pictures) put(aside, join("before", name), picture);
    put(aside, "before.json", JSON.stringify({ list: asked, kit: made.kit }));
  }
  return sayChanges(list, made.kit, planOf(list, made.kit, settings, sheetsIn(settings, sourceOf(settings).files)));
}

/** @param {string} aside @param {string} name @param {string | Buffer} what */
function put(aside, name, what) {
  mkdirSync(dirname(join(aside, name)), { recursive: true });
  writeFileSync(join(aside, name), what);
}

const inPage = (/** @type {string} */ words) => words.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/**
 * A page with each look that is another now, before and after. None where all are the same.
 * @param {string} aside @param {Kit} before @param {Awaited<ReturnType<typeof generate>>} after
 */
function pageOf(aside, before, { kit, pictures }) {
  const looksOf = (/** @type {Kit} */ k, /** @type {string} */ part) => new Map(k.components.filter((c) => c.name === part).flatMap((c) => c.variants.map((v) => /** @type {const} */ ([lookName(v.look), v]))));
  rmSync(join(aside, "after"), { recursive: true, force: true });
  /** A look's picture has some room round it. */
  const wide = (/** @type {import("./kit-format.mjs").Variant | undefined} */ v) => (v ? v.size.width + 16 : 0);
  let looks = 0;
  const parts = [...new Set([before, kit].flatMap((k) => k.components.map((c) => c.name)))].flatMap((part) => {
    const [was, is] = [looksOf(before, part), looksOf(kit, part)];
    let widest = 240;
    const its = [...new Set([...was.keys(), ...is.keys()])].flatMap((look) => {
      const [a, b] = [was.get(look), is.get(look)];
      const old = a && existsSync(join(aside, "before", a.picture)) ? readFileSync(join(aside, "before", a.picture)) : undefined;
      const now = b && pictures.get(b.picture);
      if (old && now?.equals(old)) return [];
      if (b && now) put(aside, join("after", b.picture), now);
      widest = Math.max(widest, Math.ceil(wide(a) + wide(b)) + 20);
      const shown = (/** @type {string} */ when, /** @type {typeof a} */ v) => `<figure>${v ? `<img src="${when}/${inPage(v.picture)}" alt="" width="${wide(v)}">` : "<p>Not there</p>"}<figcaption>${when === "before" ? "Before" : "After"}</figcaption></figure>`;
      return [`<article><h3>${inPage(look)}</h3><div>${shown("before", a)}${shown("after", b)}</div></article>`];
    });
    looks += its.length;
    return its.length ? [`<section style="--wide:${widest}px"><h2>${inPage(part)}</h2>\n${its.join("\n")}\n</section>`] : [];
  });
  if (!looks) return;
  put(aside, "measured.html", `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Before and after</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:2rem;color:#111;background:#fff}h1{font-size:1.25rem;margin:0}h2{font-size:1rem;margin:2.5rem 0 0;grid-column:1/-1}h3{font-size:.875rem;font-weight:400;margin:0 0 .5rem}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,var(--wide)),1fr));gap:1.5rem 2rem;align-items:end}article>div{display:flex;flex-wrap:wrap;align-items:end;gap:1rem}figure{margin:0;max-width:100%}img{display:block;max-width:100%;border:1px solid #ddd}figcaption{color:#555;font-size:.875rem}</style>
<h1>${inPage(kit.project)}: the looks that changed</h1>
${parts.join("\n")}
</html>
`);
  return { file: join(aside, "measured.html"), looks };
}

if (isRun(import.meta.url)) {
  const given = process.argv.slice(2);
  const [file, from, ...more] = given.filter((a) => !/^--(write|measure)$/.test(a));
  const asked = given.filter((a) => /^--(write|measure)$/.test(a));
  try {
    const strange = [file, from].find((a) => a?.startsWith("-")) ?? more[0];
    if (!file || !from || strange || asked.length > 1) throw new Error(`${strange ? `${JSON.stringify(strange)} means nothing here. ` : ""}Say which settings to use, and the file with the changes: node from-figma.mjs settings.mjs changes.json. Alone it says what would change. Then add --write to write that, or --measure to see what arrived.`);
    if (!existsSync(from)) throw new Error(`There is no file ${from}. In the plugin's window in Figma, press Your changes, then Copy or Save as a file.`);
    const settings = await settingsFrom(file);
    console.log(await fromFigma(settings, readFileSync(realpathSync(from), "utf8"), /** @type {"write" | "measure" | undefined} */ (asked[0]?.slice(2)), undefined, console.error));
  } catch (e) {
    console.error(/** @type {Error} */ (e).message);
    process.exit(1);
  }
}
