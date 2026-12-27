/** Where the website stands, and where it leads. */
export const ORIGIN = "https://tasos.outboxed.net";
export const BASE = "/nostos/";
export const GITHUB = "https://github.com/anastasioskoutsofavas-cyber/nostos";
/** The starter of the newest release, as a file. */
export const STARTER = `${GITHUB}/releases/latest/download/nostos-starter.zip`;
export const BASE_UI = "https://base-ui.com";
export const storybook = (story?: string) => `${BASE}storybook/${story ? `?path=/story/${story}` : ""}`;
