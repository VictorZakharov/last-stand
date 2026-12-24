// `lab village`'s culls under a low sun: what a cull leaves out casts no sun shadow in that frame (`world/doorways.ts`,
// `world/behindWalls.ts`), and by the player's own clock the sun stands low each morning and evening, when a thing
// hidden behind a building may throw its shadow out past it. The sweep (`villageSweep.ts`) reads midnight and noon,
// whose shadows are short, so here each stand out of doors is read at hours with the sun low to either side, over the
// shoulder, and its frame with every cull held to its frame with none. `canary` has the culls leave out all they may.
import type { Lab } from './lab';
import { boundsOf, Box3, type Node, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { holdCullsOff } from '../../../src/world/culls';
import { cullForEngine, setDoorCull } from '../../../src/world/doorways';
import { drawFrame } from './light';
import { viewMode } from '../../../src/core/renderer';
import { changedShare, viewBy } from './villageHallCull';
import { changedStill, MOST_CHANGED, standOn, stands } from './villageSweep';
import type { LightsChecked } from './villageLights';

/** the hours read: the sun is on the horizon at 6:30 and 19:30 (`DAY` in data/village.ts) */
const LOW_SUN = [7.5, 9, 17, 18.5];
/** the frames given to settle after a turn of the hour */
const SETTLE = 20;

/** `hour` as a clock says it. */
const clockOf = (hour: number): string => `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;

/** Every part the culls leave out of the frame as it stands. */
function leftOut(): Node[] {
  const shown: Node[] = [];
  G.scene.traverse((part) => { if (part.visible) shown.push(part); });
  const showAgain = cullForEngine(G.camera);
  const out = shown.filter((part) => !part.visible);
  showAgain();
  return out;
}

/** `part` in a few words: its name and those over it, and where its middle stands. */
function named(part: Node): string {
  const names: string[] = [];
  for (let at: Node | null = part; at?.parent; at = at.parent) names.unshift(at.name || 'unnamed');
  const middle = boundsOf(part, new Box3()).getCenter(new Vec3());
  return `${names.join(' > ')} at ${middle.toArray().map((value) => value.toFixed(1)).join(', ')}`;
}

/** The parts the culls leave out whose going shows where the hero stands now, the most first: each hidden in turn from
 *  the frame drawn whole, and held to the whole frame drawn right after it (the sun's map is drawn again as a caster
 *  goes or comes: held to one whole frame drawn before them all, every part read 0.006% apart). */
function partsMissed(lab: Lab): string[] {
  const parts = leftOut();
  // (a part hidden is out of the frame after the next)
  const drawn = (): ReturnType<typeof drawFrame> => {
    drawFrame(lab);
    return drawFrame(lab);
  };
  holdCullsOff(true);
  try {
    const missed = parts.map((part) => {
      part.visible = false;
      const without = drawn();
      part.visible = true;
      return { part, share: changedShare(without, drawn()) };
    });
    return missed.filter(({ share }) => share > MOST_CHANGED / 4).sort((one, two) => two.share - one.share)
      .map(({ part, share }) => `${percent(share)} ${named(part)}`);
  } finally {
    holdCullsOff(false);
  }
}

/** `share` of a frame in words. */
const percent = (share: number): string => `${(share * 100).toFixed(4)}%`;

/** Every stand out of doors held, culled, to its frame drawn whole, with the sun low. */
export async function cullsUnderLowSun(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const view = viewMode();
  const reads: { key: string; changed: number; missed: string[] }[] = [];
  try {
    await viewBy(lab, 'third');
    for (const stand of stands().filter(({ room }) => !room)) {
      await standOn(lab, stand);
      for (const hour of LOW_SUN) {
        holdHour(hour);
        await lab.step(SETTLE);
        const key = `${stand.name} ${clockOf(hour)}`;
        const changed = await changedStill(lab, `low sun: ${key}`, canary);
        reads.push({ key, changed, missed: changed > MOST_CHANGED && !canary ? partsMissed(lab) : [] });
      }
    }
  } finally {
    holdCullsOff(false);
    setDoorCull('door');
    holdHour(null);
    await viewBy(lab, view);
  }
  const wrong = reads.filter(({ changed }) => changed > MOST_CHANGED);
  const most = reads.reduce((worst, read) => (read.changed > worst.changed ? read : worst));
  return {
    lines: [`low sun: ${reads.length} frames culled and whole, ${percent(most.changed)} of one's pixels apart at most `
      + `(${most.key})`],
    problems: wrong.map(({ key, changed, missed }) => `low sun: ${key}: the culls changed ${percent(changed)} of the `
      + `frame: ${missed.join('; ') || 'no part of them alone'}`),
    caught: canary ? wrong.length > 0 : null,
    moments: [],
  };
}
