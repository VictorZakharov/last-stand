// `lab seats` as it says what it found: each run's figures in lines, then all of them as one table.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, REPO } from './paths.mjs';
import { REPORTS } from './seatPlay.mjs';
import { playIncidents } from './seatsIncidents.mjs';
import { MODES, playRun } from './seatsRuns.mjs';

const SIZES = [8, 16, 32, 64];
const BUILT = ['server/fight/dist/fight.js', 'server/relay/node_modules/ws'];

const one = (value) => value.toFixed(1);
const whole = (value) => String(Math.round(value));

const corrected = ({ rate, middle, most }) =>
  `${one(rate)} a minute of each, ${one(middle)} cm at the middle, ${whole(most)} at most`;

function linesOf({ title, size, seated, asked, result }) {
  const room = seated === size ? `${size} players` : `${seated} players in a room for ${size}`;
  const heading = `${room}, ${title} (${asked} reports a second to deliver):`;
  if (!result) return [heading];
  const { heard, expected, lost, transit, worlds, gap, partners, foes } = result;
  const lines = [
    heading,
    `  Delivered ${heard} of ${expected} reports (${lost} lost), through the relay in ${transit.join(' / ')} ms `
      + `(half / 95% / 99%). ${whole(result.fanOut)} messages a second in all.`,
    `  Partners corrected ${corrected(partners)}.`,
    `  Host's upload ${one(result.up)} KB and ${whole(result.upMessages)} messages a second, the others' `
      + `${one(result.othersUp)} KB; the most a player hears ${whole(result.down)} KB a second.`,
    `  CPU a second: relay ${whole(result.relay)} ms, fight service ${whole(result.service)} ms, nine in ten steps `
      + `within ${one(result.step)} ms. Memory ${result.memory.map(whole).join(' and ')} MB. The harness at most `
      + `${whole(result.late)} ms late.`,
  ];
  if (result.leader) lines.push(`  The leader's game spent ${whole(result.leader)} ms a second on the fight.`);
  if (worlds) {
    lines.splice(2, 0, `  Snapshots: ${one(worlds)} a second at the least, ${whole(gap)} ms apart at most. `
      + `Foes corrected ${corrected(foes)}.`);
  }
  return lines;
}

const COLUMNS = {
  Room: ({ size, seated }) => (size === seated ? `${size}` : `${seated} of ${size}`),
  Fight: ({ title }) => title,
  'Reports a second to deliver': ({ asked }) => asked,
  'Lost of reports sent': ({ result }) => `${result.lost} of ${result.expected}`,
  'Relay 50 / 95 / 99% (ms)': ({ result }) => result.transit.join(' / '),
  'Snapshots a second': ({ result }) => (result.worlds ? one(result.worlds) : 'none sent'),
  'Partner corrections a minute, middle / most (cm)': ({ result: { partners } }) =>
    `${one(partners.rate)}, ${one(partners.middle)} / ${whole(partners.most)}`,
  'Host upload (KB/s)': ({ result }) => one(result.up),
  'Most heard (KB/s)': ({ result }) => whole(result.down),
  'Relay CPU (ms/s)': ({ result }) => whole(result.relay),
  'Fight CPU (ms/s)': ({ result }) => (result.leader ? `${whole(result.leader)}, the leader's` : whole(result.service)),
};

/** Runs' figures as a table for a PR. */
export function tableOf(runs) {
  const names = Object.keys(COLUMNS);
  const always = names.slice(0, 3);
  const cell = (run, name) => (run.result || always.includes(name) ? COLUMNS[name](run) : 'not carried');
  const rows = runs.map((run) => names.map((name) => cell(run, name)));
  return [names, names.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');
}

/** What goes wrong in a room of each size, one room at a time. The exit code. */
async function runIncidents(sizes, options) {
  let failed = false;
  for (const size of sizes) failed = (await playIncidents({ size, ...options })).length > 0 || failed;
  return failed ? 1 : 0;
}

/** The command: every size and fight asked for, one at a time. Its exit code. */
export async function runSeats({ seats, modes, seconds, ping, jitter, canary, incidents, 'mob-reports': mobReports }) {
  const missing = BUILT.filter((path) => !existsSync(join(REPO, path)));
  if (missing.length) {
    console.error(`FAILED: not built: ${missing.join(', ')} (npm ci --prefix server/relay, npm run fight:build)`);
    return 1;
  }
  const link = { half: ping / 2, jitter };
  const sizes = seats?.map(Number) ?? SIZES;
  console.log(`Each player ${ping} ms round trip from the relay and up to ${jitter} ms more each way.`);
  if (mobReports !== REPORTS) {
    console.log(`Mob players say where their unseen heroes are ${mobReports} a second, not the game's ${REPORTS}.`);
  }
  if (incidents) return runIncidents(sizes, { link, mobReports });
  console.log(`${seconds} s measured a fight.`);
  const runs = [];
  let failed = 0;
  for (const size of sizes) {
    for (const mode of modes ?? Object.keys(MODES)) {
      const run = await playRun({ mode, size, seconds, link, canary, mobReports });
      runs.push(run);
      console.log(linesOf(run).join('\n'));
      for (const problem of run.problems) console.log(`  FAILED: ${problem}`);
      if (run.problems.length) failed++;
    }
  }
  const folder = join(OUT, 'seats');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'runs.json'), JSON.stringify(runs, null, 1));
  if (runs.length > 1) console.log(`\n${tableOf(runs)}`);
  if (canary) {
    // (by its losses alone: a run failed for a busy PC would hide a count that sees none)
    const caught = runs.every(({ result }) => result?.lost > 0);
    console.log(caught ? 'Canary caught: every run counted its losses.' : 'FAILED: a run lost messages and counted none');
    return caught ? 0 : 1;
  }
  return failed ? 1 : 0;
}
