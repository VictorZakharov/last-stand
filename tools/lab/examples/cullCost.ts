// What the village's culls cost the page a frame (`src/world/doorways.ts`): `cullForEngine` and its undoing timed at
// the sweep's stands out of doors, over the shoulder, with the eye moved a little each call, as while he walks (what
// stands behind the buildings is asked again as the eye moves), and with it still.
//   npm run lab -- probe tools/lab/examples/cullCost.ts --canary        (--ab=<sha> beside main)
//
// The times are the browser's own clock's: on a shared PC compare the two sides of one run. `--canary` holds each call
// up by half a millisecond, which must be read.
import type { Lab, Report } from '../page/lab';
import { G } from '../../../src/state';
import { cullForEngine } from '../../../src/world/doorways';
import { viewBy } from '../page/villageHallCull';
import { toLobby } from '../page/hallMoves';
import { standOn, stands } from '../page/villageSweep';

/** the calls timed together, and how many such rounds each stand's middle one is taken from */
const CALLS = 100;
const ROUNDS = 7;
/** how far the eye moves a call (m) */
const STEP = 0.001;
/** the most a call may cost with the eye moving (ms), and what the canary adds to each */
const MOST_MS = 0.2;
const PLANTED_MS = 0.5;

interface Options { canary?: boolean }

const realNow = (): number => window.__labClock.realNow();

/** The parts of the village a call leaves out of the frame. */
function leftOut(): number {
  const shown: { visible: boolean }[] = [];
  G.scene.traverse((part) => { if (part.visible) shown.push(part); });
  const showAgain = cullForEngine(G.camera);
  const out = shown.filter((part) => !part.visible).length;
  showAgain();
  return out;
}

/** One call's time (ms), the middle of the rounds, the eye moved `step` before each. */
function callTime(step: number, planted: number): number {
  const { position } = G.camera;
  const from = position.x;
  const rounds: number[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const started = realNow();
    for (let call = 0; call < CALLS; call++) {
      position.x += step;
      cullForEngine(G.camera)();
      for (const until = realNow() + planted; planted > 0 && realNow() < until;);
    }
    rounds.push((realNow() - started) / CALLS);
    position.x = from;
  }
  return rounds.sort((one, two) => one - two)[ROUNDS >> 1];
}

export default async function cullCost(lab: Lab, options: Options): Promise<Report> {
  // (the set-up's run is a battleground's: the village's culls run in the village alone)
  await toLobby(lab);
  await viewBy(lab, 'third');
  const planted = options.canary ? PLANTED_MS : 0;
  const reads: { name: string; out: number; moving: number; still: number }[] = [];
  for (const stand of stands().filter(({ room }) => !room)) {
    await standOn(lab, stand);
    callTime(STEP, 0);
    reads.push({ name: stand.name, out: leftOut(), moving: callTime(STEP, planted), still: callTime(0, planted) });
  }
  if (!reads.some(({ out }) => out > 0)) throw new Error('cullCost: the culls left nothing out at any stand');
  const over = reads.filter(({ moving }) => moving > MOST_MS);
  const said = (ms: number): string => `${ms.toFixed(3)} ms`;
  const text = reads.map(({ name, out, moving, still }) =>
    `${name}: ${out} left out, ${said(moving)} moving, ${said(still)} still`).join('\n');
  if (options.canary) {
    const caught = over.length === reads.length;
    return { text, problems: caught ? [] : ['the canary went unseen: calls held up read quick'] };
  }
  return { text, problems: over.map(({ name, moving }) => `${name}: the culls take ${said(moving)} a frame`) };
}
