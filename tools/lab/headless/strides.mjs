// `lab strides`: `lab stride`'s own measure (`page/stride.ts`) run in Node, a process a hero, with no browser: the
// hero built as the lab's boot builds him, run along a level floor by the game's own `Player.update`.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** the heroes, a process each */
const CLASSES = ['mage', 'ranger', 'warrior'];
/** a hero's build and all his runs take some 30 s; one past this is hung (ms) */
const HUNG = 180_000;

/** One hero's runs, read in a process of his own. */
function readHero(classId, asked) {
  return new Promise((resolve, reject) => {
    const share = fork(fileURLToPath(new URL('./stridesShare.mjs', import.meta.url)), [
      JSON.stringify({ ...asked, classId }),
    ], { silent: true, timeout: HUNG });
    let said = '';
    let report = null;
    share.stdout.on('data', (data) => { said += data; });
    share.stderr.on('data', (data) => { said += data; });
    share.on('message', (read) => { report = read; });
    share.once('error', reject);
    share.once('exit', (code) => {
      if (report && !code) resolve(report);
      else reject(new Error(`strides: the ${classId} ended with ${code}\n${said.slice(-2000)}`));
    });
  });
}

/**
 * The heroes asked for (`classes`; all by default), each through his runs side by side.
 * @returns {Promise<{ lines: string[], problems: string[] }>}
 */
export async function strides({ classes = CLASSES, ...asked }) {
  const reports = await Promise.all(classes.map((classId) => readHero(classId, asked)));
  return {
    lines: reports.flatMap((report) => report.lines),
    problems: reports.flatMap((report) => report.problems),
  };
}
