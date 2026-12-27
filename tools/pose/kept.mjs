// The studio kept up between commands (`npm run pose -- --keep`, a background task): its page, its engine and the
// room already built, so a pose is tried in seconds. A command finds it by the note it leaves and sends it its words;
// it answers with the lines as they come. The page is loaded again only when the code has changed since: values tried
// by `--set` and `--tries` never load it. (Each command had a server, a browser and a page of its own: 60 s a look.)
import { rmSync, watch, writeFileSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';
import { Queue, refusal } from '../lab/node/server.mjs';
import { ENDS, NOTE, ROOT } from './places.mjs';
import { closeStudio, openStudio, reloadPage } from './studio.mjs';

/** the code a page is made of */
const CODE = ['src', 'tools/pose', 'tools/lab/page', 'tools/lab/headless'];
const IS_CODE = /\.(ts|mjs|html)$/;
/** what a tool writes under those folders, which is no code */
const WRITTEN = /(^|[\\/])out[\\/]/;

/** how long after the last save the page is loaded again (ms) */
const SAVED = 700;

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** The studio kept up till it's stopped, each command sent to it run by `run(studio, words, say)`
 *  (whether it failed). */
export async function keepStudio(run) {
  const began = performance.now();
  const studio = await openStudio();
  let changed = false;
  let saved = 0;
  /** whether the keeper's room has been asked for: stood again with the page */
  let staged = false;
  const queue = new Queue();
  const reload = async (say) => {
    if (!changed) return;
    const reloading = performance.now();
    changed = false;
    studio.errors.length = 0;
    await reloadPage(studio);
    await studio.page.evaluate((keeps) => keeps && window.poseStudio.stage(), staged);
    say(`the code changed: loaded again in ${seconds(performance.now() - reloading)}`);
  };
  const watches = CODE.map((folder) => watch(join(ROOT, folder), { recursive: true }, (_, file) => {
    if (!file || !IS_CODE.test(file) || WRITTEN.test(file)) return;
    changed = true;
    // (loaded again as the saves stop, not as the next command comes: it's ready by the time one does)
    clearTimeout(saved);
    saved = setTimeout(() => queue.add(() => reload(console.log).catch(() => { changed = true; })), SAVED);
  }));
  const server = http.createServer((request, response) => {
    const refused = refusal(request, server.address().port);
    if (refused) {
      response.writeHead(403).end(refused);
      return;
    }
    let text = '';
    request.on('data', (chunk) => { text += chunk; });
    request.on('end', () => queue.add(() => answer(JSON.parse(text), response)));
  });

  async function answer({ words, stop }, response) {
    const say = (line) => response.write(`${line}\n`);
    if (stop) {
      response.end('the studio is stopped\n');
      for (const one of watches) one.close();
      rmSync(NOTE, { force: true });
      await closeStudio(studio);
      process.exit(0);
    }
    let failed = true;
    try {
      await reload(say);
      failed = await run(studio, words, say);
      staged ||= words.includes('--keeper');
    } catch (error) {
      say(`FAILED ${[error.message, ...studio.errors].join('\n')}`);
      // (a page left broken is loaded again for the next)
      changed = true;
    }
    response.end(`${ENDS}${failed ? 1 : 0}\n`);
  }

  await new Promise((up) => { server.listen(0, '127.0.0.1', up); });
  writeFileSync(NOTE, JSON.stringify({ port: server.address().port, pid: process.pid }));
  console.log(`the studio is up in ${seconds(performance.now() - began)}: npm run pose -- --stop ends it`);
}
