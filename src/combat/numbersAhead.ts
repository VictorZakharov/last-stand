// The numbers the hero's own blows show, painted before the first of them lands. Each kind's digits in each colour are
// a strip of their own in the labels' atlas (ui/overlay/glyphs.ts), laid out, painted and copied to the GPU as a
// number first asks for them: with a phone's CPU (`lab perf --throttle 4`) that was a third of the first hit's frame,
// 105 ms of the page's work where a shooting frame takes 31. So the ones this hero can show are readied in the lobby,
// a step a frame, the first of them under the loading screen, and the training dummies' readout with them.
import { NUMBER_COLORS } from '../data/balance';
import { G } from '../state';
import { dropSampleReadout, paintSampleReadout } from '../ui/damageMeter';
import { FLOAT_COLOR, floatRatio, readyFloat, type FloatKind } from '../ui/floaters';
import { atlasReady } from '../ui/overlay/atlas';
import { fontsLoaded } from '../ui/overlay/layer';
import { qualityLevel } from '../core/quality';
import { sizeMoving } from '../ui/scale';
import type { DamageType } from '../types';

/** a kind of number in one colour */
type Look = readonly [FloatKind, number | string];
/** something readied a frame at a time: whether it's done */
type Step = () => boolean;

/** whether they're readied at all (`lab perf --require-hit --canary` turns it off, which its check must catch) */
export const NUMBERS_AHEAD = { on: true };

/** what's left to ready, and what it was listed for: another hero, level, size or font lists it anew */
let left: Step[] = [];
let listedFor = '';

const isType = (tag: string): tag is DamageType => tag in NUMBER_COLORS;

/** Every number this hero can show, the likeliest first: his blows' and their crits' by his skills' damage, a
 *  headshot's (an arrow's or a fist's: physical) and a backstab's, what he takes and what he's healed. */
function looksOf(skills: readonly { tags: string[] }[]): Look[] {
  const types = new Set(skills.flatMap((skill) => skill.tags).filter(isType));
  const colors = new Set([...types].map((type) => NUMBER_COLORS[type]));
  const blows = [...colors].flatMap((color): Look[] => [['dmg', color], ['crit', color]]);
  const heads: Look[] = types.has('physical') ? [['head', NUMBER_COLORS.physical], ['back', NUMBER_COLORS.physical]] : [];
  return [...blows, ...heads, ['player', FLOAT_COLOR.taken], ['heal', FLOAT_COLOR.healed]];
}

/** Every step for the hero with `skills` at `ratio`: his numbers, then the dummies' readout. */
function stepsOf(skills: readonly { tags: string[] }[], ratio: number): Step[] {
  return [
    ...looksOf(skills).map(([kind, color]): Step => () => readyFloat(kind, color, ratio)),
    () => { paintSampleReadout(ratio); return true; },
    () => { dropSampleReadout(); return true; },
  ];
}

/** A step of readying them, each frame of the lobby: nothing once they are. */
export function readyNumbers(): void {
  if (!NUMBERS_AHEAD.on || !G.player || sizeMoving()) return;
  const ratio = floatRatio();
  const now = `${G.player.cls.id} ${qualityLevel()} ${ratio} ${fontsLoaded()}`;
  if (now !== listedFor) {
    listedFor = now;
    left = stepsOf(G.player.cls.skills, ratio);
  }
  if (left.length && atlasReady() && left[0]()) left.shift();
}
