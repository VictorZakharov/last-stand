// `lab folkheads --slow`: Bertram on a device slow to compile what his head is drawn with, or one that refuses it: his
// tavern must open all the same, and he mustn't be seen in it till all of
// him can be drawn. Shown sooner, he was hair and
// eyes with no face.
import type { Node } from './sceneApi.ts';
import { realWait, type Lab, type Pictured, type Report } from './lab';
import type { FolkHeadsOptions } from './folkHeads';
import { Worn } from '../../../src/entities/models/person/worn';
import { GROWING } from '../../../src/entities/models/person/growing';
import { PIPELINES, refuseHeld, releaseHeld } from '../../../src/engine/pipelinesAside';
import { clearFaults } from '../../../src/engine/said';
import { enterRoom } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { drawNow } from './light';
import { builtRoom } from './roomFrame';
import { WAITED_MOST } from './whileStepped';
import { takeWhole } from './wholeFolk';

/** how long the device takes over his pipelines, in the game's time (s): a slow phone's, with room to spare */
const SLOW = 60;
/** how long his door may take with no head come (real ms, as `HELD_MOST` in puttingOn.ts is, 8 s, and the room's own
 *  build): counted in frames it was given up on after 3 s, which 1200 undrawn ones take */
const OPENED_WITHIN = 40_000;
/** how many frames are stepped between two breaths of the page's own, and how long a breath is (ms) */
const STEPPED = 30, BREATH = 5;

/** `seconds` of the game undrawn, or till `done`. */
async function passed(lab: Lab, seconds: number, done?: () => boolean): Promise<void> {
  const { realNow } = window.__labClock, began = realNow(), { drawing } = lab;
  lab.drawing = false;
  for (let frame = 0; frame < seconds * 60 && !done?.() && realNow() - began < WAITED_MOST; frame += STEPPED) {
    await lab.step(STEPPED);
    await realWait(BREATH);
  }
  lab.drawing = drawing;
}

/** The room drawn till nothing it's drawn with is still compiling: a refusal has all of it drawn another way
 *  (`PIPELINES.depthRefused`), each made as it's first asked for. */
async function drawnWhole(lab: Lab): Promise<void> {
  const { realNow } = window.__labClock, began = realNow();
  for (let quiet = 0; quiet < 3 && realNow() - began < WAITED_MOST;) {
    drawNow(lab);
    quiet = PIPELINES.compiling ? 0 : quiet + 1;
    await realWait(BREATH);
  }
}

/** The tavern entered with his head kept back: how long its door took (s). */
async function openedWithoutHim(lab: Lab): Promise<string> {
  const { realNow } = window.__labClock, began = realNow(), inside = (): boolean => G.arena.room === 'tavern';
  enterRoom('tavern');
  while (!inside() && realNow() - began < OPENED_WITHIN) await passed(lab, 1, inside);
  if (!inside()) throw new Error(`the tavern never opened without him (${OPENED_WITHIN / 1000} s)`);
  return ((realNow() - began) / 1000).toFixed(1);
}

/** Bertram met with every pipeline his head is drawn with held back, then let go (`late`), or refused. */
export async function folkWaits(lab: Lab, { slow, canary }: FolkHeadsOptions): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  // (his door held no longer than a player's is)
  GROWING.finest = true;
  PIPELINES.hold = 'beside';
  lines.push(`his door opened ${await openedWithoutHim(lab)} s after it was asked for, no head come`);
  const { root, worn } = (builtRoom('tavern') as unknown as { keeper(): { root: Node; worn: Worn } }).keeper();
  const stood = { root, joint: root.getObjectByName('keeper head')! };
  if (worn.real) throw new Error('Bertram had his head before it could be held back: the page must be booted cold');
  if (root.visible) problems.push('Bertram is shown with no head');
  // (the canary: the device makes them at once, so he's shown where he should still wait)
  await passed(lab, 1);
  if (canary) releaseHeld();
  await passed(lab, SLOW);
  if (!canary && !PIPELINES.compiling) problems.push('nothing of his was held back');
  const early = root.visible ? `shown after ${SLOW} s with ${PIPELINES.compiling} of his pipelines not made` : null;
  lines.push(`Bertram, his pipelines held back for ${SLOW} s: ${early ?? 'not seen'}`);
  if (canary) {
    if (!early) problems.push('the canary: a head put on before its time went unseen');
    return { text: lines.join('\n'), problems, moments };
  }
  if (early) problems.push(`Bertram was ${early}`);
  if (slow === 'refused') refuseHeld(); else releaseHeld();
  await passed(lab, SLOW, () => !!worn.real);
  await passed(lab, 1);
  const seen = root.visible ? 'he is shown' : 'he is not shown';
  lines.push(`his pipelines ${slow === 'refused' ? 'refused' : 'made'}: ${seen}`);
  if (slow === 'refused' && root.visible) problems.push("Bertram wears a head this device can't draw");
  if (slow === 'late' && !(worn.real && root.visible)) problems.push('Bertram never came');
  await drawnWhole(lab);
  takeWhole(lab, stood, slow === 'refused' ? 'refused' : 'made', moments);
  // (the refusals planted here)
  if (slow === 'refused') clearFaults();
  return { text: lines.join('\n'), problems, moments };
}
