// `npm run lab -- bosshabits`: its command line and its run, in the command line's own process
// (node/commands/AGENTS.md).
import { rm } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { labError } from '../errors.mjs';
import { OUT } from '../paths.mjs';
import { habitsRead } from '../bossHabitsRead.mjs';

const HEROES = ['warrior', 'mage', 'ranger'];
const BOSSES = ['colossus', 'thornheart', 'cantor', 'twinslab', 'stag', 'rootmother', 'deepstone'];
/** the bosses the canary meets: those whose slam it warns of too late */
const CANARY_BOSSES = ['colossus', 'thornheart'];
/** the seconds a habit meets a boss for, and how many times each */
const SECONDS = 60;
const TIMES = 2;
/** the most worker threads: each holds a game of its own, and this PC is shared */
const WORKERS = 8;
/** the furthest off a server's copy may be read (m): one taken to stand would be 4.7 off */
const COPY_MISSED = 1.5;
/** the canary's warning (s): no one walks out of a ring in it */
const NO_WARNING = 0.35;

/** What a boss reads, as given: `lead=0,slamOn=0`. */
function readsOf(given) {
  const pairs = (given ?? '').split(',').filter(Boolean).map((pair) => pair.split('='));
  const wrong = pairs.find(([name, value]) => !name || value === undefined || Number.isNaN(Number(value)));
  if (wrong) throw labError(`bosshabits: a setting is name=number, not "${wrong.join('=')}"`);
  return Object.fromEntries(pairs.map(([name, value]) => [name, Number(value)]));
}

/** Every job: each boss met by each hero in each habit, `times` times. */
function jobsOf(options, fights) {
  const heroes = options.classes ?? HEROES;
  const met = options.bosses ?? (options.canary ? CANARY_BOSSES : BOSSES);
  const bosses = fights.habitBosses().filter(({ boss }) => met.includes(boss));
  const reads = readsOf(options.set);
  const warns = options.canary ? NO_WARNING : undefined;
  return bosses.flatMap((boss) => fights.HABITS.flatMap((habit) => heroes.flatMap((hero) =>
    Array.from({ length: options.times ?? TIMES }, (_, index) => ({
      hero, level: 'medium', reads, warns, habit: { ...boss, habit, seconds: SECONDS, seed: 100 + index },
    })))));
}

/** `lab bosshabits`, run by the command line itself: the fights built for Node, no browser, no lab server. */
export default {
  summary:
    "how every boss meets a player's habits, in Node: standing still, running round " +
    "them, weaving, hovering at a slam's edge, and the two who answer what they see; the hits landed a " +
    "minute, by attack; fails where a habit goes unpunished or a blow can't be dodged (in full: " +
    "commands/bosshabits.md)",
  help: 'what each boss lands on each habit of a player, and whether what they do can be dodged',
  options: {
    classes: { kind: 'list', usage: 'a,b', choices: HEROES, help: 'the heroes walked (all three by default)' },
    bosses: { kind: 'list', usage: 'a,b', choices: BOSSES, help: 'the bosses met (all by default)' },
    times: { kind: 'number', usage: 'n', help: `the minutes each habit meets each boss (${TIMES} by default)` },
    workers: { kind: 'number', usage: 'n', help: `the threads the meetings are shared among (${WORKERS} at most)` },
    set: { kind: 'text', usage: 'lead=0,slamOn=0', help: 'what a boss reads of a hero changed (`BOSS_AI.reads`)' },
    canary: { kind: 'switch', help: 'a slam warned too late to leave: must be caught' },
  },
  run: async (options) => {
    const began = performance.now();
    const { buildAiFights } = await import('../../headless/aiFightsBuild.mjs');
    const { playShared } = await import('../../headless/aiFightsShared.mjs');
    const folder = join(OUT, 'bosshabits', String(process.pid));
    try {
      const file = await buildAiFights(folder);
      const fights = await import(pathToFileURL(file).href);
      const jobs = jobsOf(options, fights);
      const results = await playShared(
        file,
        jobs,
        options.workers ?? Math.min(WORKERS, Math.ceil(availableParallelism() / 2))
      );
      const { lines, problems } = habitsRead(
        jobs.map(({ habit, hero }, index) => ({ ...habit, hero, ...results[index][0] }))
      );
      const missed = fights.copyMissed();
      lines.push(`a dedicated server's copy, running: read ${missed.toFixed(1)} m off where it will be`);
      if (missed > COPY_MISSED) problems.push(`a server's copy is read ${missed.toFixed(1)} m off where it will be`);
      console.log(lines.join('\n'));
      console.log(`(${((performance.now() - began) / 1000).toFixed(1)} s)`);
      const said = options.canary ? problems.filter((problem) => problem.includes('can\'t be left')) : problems;
      if (options.canary) {
        console.log(said.length ? `canary caught: ${said[0]}` : 'FAILED: canary: a slam no one can leave passed');
        return said.length ? 0 : 1;
      }
      for (const problem of said) console.log(`FAILED: ${problem}`);
      return said.length ? 1 : 0;
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  },
};
