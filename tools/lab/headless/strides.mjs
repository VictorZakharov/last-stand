// `lab strides`: `lab stride`'s own measure (`page/stride.ts`) run in Node, a process a hero, with no browser: the
// hero built as the lab's boot builds him, run along a level floor by the game's own `Player.update`.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** the heroes */
const CLASSES = ['mage', 'ranger', 'warrior'];
/** the warrior's ways of holding his weapons */
const STYLES = ['oneHanded', 'shield', 'twoHanded', 'dual', 'bare'];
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
    share.on('message', (read) => {
      if (read.said) console.error(`strides: ${read.said}`);
      else report = read;
    });
    share.once('error', reject);
    share.once('exit', (code) => {
      if (report && !code) resolve(report);
      else reject(new Error(`strides: the ${classId} ended with ${code}\n${said.slice(-2000)}`));
    });
  });
}

/** Each hero's every run apart, for every way he holds his weapons: what a process reads. Filmed, all his runs are one
 *  process's, which builds him afresh for each. */
function apart(classes, { runs, gear, ...asked }) {
  return classes.flatMap((classId) => {
    const styles = classId === 'warrior' ? (gear ?? STYLES).map((style) => [style]) : [undefined];
    const shares = asked.film ? [runs] : runs.map((run) => [run]);
    return styles.flatMap((style) => shares.map((share) => {
      return { classId, asked: { ...asked, gear: style, runs: share } };
    }));
  });
}

/** `tasks` done `lanes` at a time, their reports in the order asked. */
async function sideBySide(tasks, lanes) {
  const reports = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(lanes, tasks.length) }, async () => {
    while (next < tasks.length) {
      const mine = next++;
      reports[mine] = await readHero(tasks[mine].classId, tasks[mine].asked);
    }
  }));
  return reports;
}

/**
 * The heroes asked for (`classes`; all by default), a process each and side by side; or, `lanes` given, every run a
 * process of its own, so many at a time (`runs` all of them by name). A hero built once and run again starts from what
 * his last run left in him: the same turn back read an arm thrown over by 160 degrees after a turn aside, and none
 * alone.
 * With `film` they are drawn instead (`drawBody.mjs`): `moments`, a film's frames in turn.
 * @returns {Promise<{ lines: string[], problems: string[], moments: object[] }>}
 */
export async function strides({ classes = CLASSES, lanes, runs, ...asked }) {
  const reports = lanes
    ? await sideBySide(apart(classes, { ...asked, runs }), lanes)
    : await Promise.all(classes.map((classId) => readHero(classId, { ...asked, runs })));
  return {
    lines: reports.flatMap((report) => report.lines),
    problems: reports.flatMap((report) => report.problems),
    moments: reports.flatMap((report) => report.moments),
  };
}
