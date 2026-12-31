// `lab sitmotions`: the heroes sat with each thing they can hold on each kind of seat by the game's own code, dealt
// over a few processes in Node (`sitMotionsShare.mjs`), and what they found put together.
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { drawPlan } from './chairPlan.mjs';
import { SEAT_KINDS } from './seatStage.mjs';

/** each class's share of the processes: a warrior has the most to hold */
const SHARES = [
  { classId: 'warrior', deal: [0, 2] }, { classId: 'warrior', deal: [1, 2] },
  { classId: 'mage', deal: [0, 1] }, { classId: 'ranger', deal: [0, 1] },
];

/** into how many each share is dealt again with `--moments`, a few cases sat many times over */
const DEALT_AGAIN = 2;

/** A share's cases dealt among `DEALT_AGAIN` processes. */
const dealtAgain = ({ classId, deal: [mine, among] }) => Array.from({ length: DEALT_AGAIN }, (_, part) => (
  { classId, deal: [mine + part * among, among * DEALT_AGAIN] }
));

/** One process's cases, each line said as it's read. */
function readShare(asked) {
  return new Promise((resolve, reject) => {
    const share = fork(fileURLToPath(new URL('./sitMotionsShare.mjs', import.meta.url)), [JSON.stringify(asked)], {
      silent: true,
    });
    const problems = [],
      plans = [];
    let read = 0,
      said = '';
    share.stderr.on('data', data => {
      said += data;
      if (process.env.SHOW) process.stderr.write(data);
    });
    share.on('message', ({ line, wrong, plan }) => {
      if (plan) {
        plans.push(drawPlan(plan.name, plan.steps).then((drawn) => console.log(drawn)));
        return;
      }
      read++;
      problems.push(...wrong);
      console.log([line, ...wrong.map((each) => `    ${each}`)].join('\n'));
    });
    share.once('error', reject);
    share.once('exit', (code) => {
      if (code) reject(new Error(`sitmotions: the ${asked.classId} ended with ${code}\n${said.slice(-1200)}`));
      else Promise.all(plans).then(() => resolve({ read, problems }), reject);
    });
  });
}

/** Every case asked for: how many were read, and what's wrong. */
export async function sitMotions({ class: classId, only, seats, canary, plan, tries, moments, most }) {
  const kinds = seats ?? Object.keys(SEAT_KINDS);
  const unknown = kinds.filter((kind) => !SEAT_KINDS[kind]);
  if (unknown.length) {
    throw new Error(`sitmotions: no seat ${unknown.join(', ')} (${Object.keys(SEAT_KINDS).join(', ')})`);
  }
  // A single holding needs a single hero. A second worker spent its whole boot sitting nobody.
  const ofClass = classId === 'warrior' && only?.length === 1 && only[0].includes('+') && !(moments > 1)
    ? [{ classId, deal: [0, 1] }]
    : SHARES.filter((share) => !classId || share.classId === classId);
  const shares = moments > 1 ? ofClass.flatMap(dealtAgain) : ofClass;
  const asked = { only, seats: kinds, canary, plan, tries, moments, most };
  const reads = await Promise.all(shares.map((share) => readShare({ ...share, ...asked })));
  const read = reads.reduce((sum, share) => sum + share.read, 0);
  // (a weapon's name spelt another way read none, and passed)
  if (!read) throw new Error(`sitmotions: no sit read (${(only ?? []).join(', ')} on ${kinds.join(', ')})`);
  return { read, problems: reads.flatMap(({ problems }) => problems) };
}
