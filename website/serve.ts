// Shows the website on this computer, as it was built.
//   node website/serve.ts [port]
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { BASE } from "./address.ts";
import { dist, fileAt } from "./files.ts";

const port = Number(process.argv[2] ?? 4500);

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  if (!pathname.startsWith(BASE)) return response.writeHead(302, { location: BASE }).end();
  const found = fileAt(pathname);
  if (!found) return createReadStream(`${dist}404.html`).pipe(response.writeHead(404, { "content-type": "text/html; charset=utf-8" }));
  // Safari plays a film only from a server that can give it in pieces.
  const { file, size, type } = found, range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? "");
  const [start, end] = range ? [Number(range[1]), range[2] ? Math.min(Number(range[2]), size - 1) : size - 1] : [0, size - 1];
  if (start >= size) return response.writeHead(416, { "content-range": `bytes */${size}` }).end();
  response.writeHead(range ? 206 : 200, { "content-type": type, "content-length": end - start + 1, "accept-ranges": "bytes", "cache-control": "no-store", ...(range ? { "content-range": `bytes ${start}-${end}/${size}` } : {}) });
  createReadStream(file, { start, end }).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}${BASE}`));
