// `npm run pose -- --bake` and `--check`: the motions agreed made into the game's (`src/data/sitMotions/`), or the
// ones kept there played against the studio's, shared out over a few processes in Node (bakeShare.mjs).
import { fork } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MOTIONS = fileURLToPath(new URL('./motions', import.meta.url));
const SHARE = fileURLToPath(new URL('./bakeShare.mjs', import.meta.url));
/** how many processes at once: a third starts in some 20 s, and more load the PC for little */
const AT_ONCE = 3;

/** whether `file` is the warrior's strikes: the game's own keys played, nothing to bake */
function strikes(file) {
  const said = JSON.parse(readFileSync(file, 'utf8'));
  return !!(said.strikes || said.taps || said.punch || said.block || said.fangs || said.spin || said.rampage);
}

/** Every motion the game plays: one tried out (`try-...`) is none of them, nor are his strikes. */
export const gameMotions = () => readdirSync(MOTIONS)
  .filter((name) => name.endsWith('.json') && !name.startsWith('try-'))
  .map((name) => join(MOTIONS, name))
  .filter((file) => !strikes(file));

/** One process's motions: whether all went well, each one's lines said as it's done. */
function shareOf(files, options) {
  return new Promise((resolve) => {
    const share = fork(SHARE, [JSON.stringify({ files, ...options })]);
    let wrong = false;
    share.on('message', ({ lines }) => {
      console.log(lines.join('\n'));
      wrong ||= lines.some((line) => line.includes('LOOK'));
    });
    share.once('exit', (code) => {
      if (code) console.log(`FAILED: ${files.map((file) => basename(file, '.json')).join(', ')} ended with ${code}`);
      resolve(!code && !wrong);
    });
  });
}

/** `files` (every motion of the game's, given none) baked or checked: whether nothing is wrong. */
export async function bakeAll(files, options) {
  const all = files.length ? files : gameMotions();
  const shares = Array.from({ length: Math.min(AT_ONCE, all.length) }, () => []);
  all.forEach((file, k) => shares[k % shares.length].push(file));
  const went = await Promise.all(shares.map((share) => shareOf(share, options)));
  return went.every(Boolean);
}
