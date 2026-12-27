// The examples, each from its own file: the one a page shows is the one whose code it gives.
import { use, type ComponentType } from "react";

type Module = Record<string, unknown>;
const examples = import.meta.glob<Module>("../examples/*.tsx");
const sources = import.meta.glob<string>("../examples/*.tsx", { query: "?raw", import: "default" });
const stories = import.meta.glob<Module>(["../../starter/stories/*.stories.tsx", "!../../starter/stories/start.stories.tsx"]);

export type Example = { It: ComponentType; code: string };
/**
 * Loads each once, and one that was lost again when it is next asked for. What is there already is marked as React marks it, so `use` gives it at once, and a page the server drew
 * is taken over as it is. `use` is called every time: a part drawn again without it, once its example has come, confuses React.
 */
const once = <T,>(load: (name: string) => Promise<T>) => {
  const asked = new Map<string, Promise<T>>(), lost = new Set<string>();
  const get = (name: string) => {
    if (!asked.has(name)) { const it = load(name); asked.set(name, it); it.then((value) => Object.assign(it, { status: "fulfilled", value }), () => lost.add(name)); }
    return asked.get(name)!;
  };
  const ask = (name: string) => { if (lost.delete(name)) asked.delete(name); return get(name); };
  return { ask, use: (name: string) => use(get(name)) };
};

export const example = once<Example>(async (slug) => {
  const path = `../examples/${slug}.tsx`, [module, code] = await Promise.all([examples[path](), sources[path]()]);
  return { It: Object.values(module)[0] as ComponentType, code: code.trimEnd().replaceAll("../../starter/src/", "./") };
});
/** One of the Storybook's, by its file and the name it is exported by: `select/Rest`. */
export const state = once<ComponentType>(async (name) => {
  const [file, exported] = name.split("/"), story = (await stories[`../../starter/stories/${file}.stories.tsx`]())[exported];
  return typeof story === "function" ? (story as ComponentType) : (story as { render: ComponentType }).render;
});
