// `fetch` as the page's, in Node: the page's own (`page.mjs`) and its workers' (`workerScope.mjs`).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** `fetch` as the page's, reading a file the module asks for by its own address (`file:`: the engine's wasm,
 *  fetched by its glue beside itself; a villager's body, by the worker that grows it) off the disk; anything else as
 *  Node fetches it. */
export function fileFetch() {
  const fetched = globalThis.fetch;
  return (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith('file:')) return fetched(input, init);
    const bytes = readFileSync(fileURLToPath(url));
    const type = url.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
    return Promise.resolve(new Response(bytes, { headers: { 'content-type': type } }));
  };
}
