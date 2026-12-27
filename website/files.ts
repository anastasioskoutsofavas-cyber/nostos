// What the website was built into, by the addresses it has.
import { statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { BASE } from "./address.ts";

export const dist = fileURLToPath(new URL("dist/", import.meta.url));
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webp": "image/webp", ".mp4": "video/mp4", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
};
/** The file at an address, how large it is and what it is; nothing when there is none. */
export function fileAt(pathname: string) {
  if (!pathname.startsWith(BASE)) return undefined;
  let name: string;
  try { name = decodeURIComponent(pathname.slice(BASE.length)); } catch { return undefined; }
  const at = join(dist, normalize(name)), file = pathname.endsWith("/") ? join(at, "index.html") : at;
  const found = file.startsWith(dist) ? statSync(file, { throwIfNoEntry: false }) : undefined;
  return found?.isFile() ? { file, size: found.size, type: TYPES[extname(file)] ?? "application/octet-stream" } : undefined;
}
