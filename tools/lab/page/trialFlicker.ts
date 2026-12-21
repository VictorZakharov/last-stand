// `lab trialzoom --spots`' slow turn: the camera turned once round him a few degrees a frame, as a middle drag turns
// it, and each of the cavern's slices read every frame for whether it's cut away and whether it eases there through
// its twin (from play, beside the arch on either side: "if you rotate camera here, you will see flicker in this
// area"). A slice the eye passes out of and back into is cut once and given back once a turn, each eased: one cut at
// once pops in or out of the frame as the view turns, and one cut and given back again and again flickers.
import type { Lab } from './lab';
import { faceCamera } from '../../../src/core/renderer';
import { builtRoom } from './roomFrame';
import { holdCutFades } from './trialFades';

/** the frames a whole turn is swept over: two degrees a frame */
const SLOW_TURN_FRAMES = 180;
/** a slice of the cavern by its name (its fading twin and ghost are named apart) */
const SLICE = /^rock \d+$/;
/** the switches a slice may make in one turn: cut once, given back once */
/** the frames after a switch its twin must be drawn in, if it eases (a fade steps before the room's cut, so a
 *  slice cut is still whole in its own frame and its twin drawn from the next) */
const EASED_WITHIN = 3;
const SWITCHES_MOST = 2;
/** every how many frames of the slow turn are pictured (20 degrees): from play, a strip at the rock's foot left of
 *  the arch came and went as it turned ("dude, come on"), which no picture at a quarter turn showed */
const PICTURED_EVERY = 10;

/** A picture of the slow turn, at its degrees from where it began. */
export type TurnPicture = (degrees: number) => Promise<void>;

/** Where a slice switched in a slow turn (the turn's degrees from where it began), and whether it eased there. */
interface Switch {
  degrees: number;
  eased: boolean;
}

/** A slow turn's reading: each slice that switched, and its switches. */
export type SlowTurn = Map<string, Switch[]>;

/** The cavern's slices cut away now. */
function slicesCut(): Set<string> {
  return new Set(builtRoom('trials').cutNow().filter((name) => SLICE.test(name)));
}

/** The slices' twins drawn now, by their slices' names. */
function twinsShown(): Set<string> {
  const shown = new Set<string>();
  builtRoom('trials').group.traverse((node) => {
    const name = node.name.replace(/ fade$/, '');
    if (name !== node.name && SLICE.test(name) && node.visible) shown.add(name);
  });
  return shown;
}

/** The camera turned once round him from `from` (radians), a step a frame, each slice's cut read every frame, and
 *  pictured every `PICTURED_EVERY` frames where `picture` is given. */
export async function slowTurn(lab: Lab, from: number, picture?: TurnPicture): Promise<SlowTurn> {
  const switches: SlowTurn = new Map();
  // (the fades let go, as in play: the rest of the command reads the cut held at once)
  holdCutFades(false);
  try {
    faceCamera(from);
    await lab.step(1);
    let before = slicesCut();
    const easing: Set<string>[] = [];
    const found: { name: string; frame: number; degrees: number }[] = [];
    for (let frame = 1; frame <= SLOW_TURN_FRAMES; frame++) {
      faceCamera(from + (Math.PI * 2 * frame) / SLOW_TURN_FRAMES);
      await lab.step(1);
      const now = slicesCut();
      easing.push(twinsShown());
      const degrees = Math.round((360 * frame) / SLOW_TURN_FRAMES);
      for (const name of new Set([...before, ...now])) {
        if (before.has(name) !== now.has(name)) found.push({ name, frame: easing.length - 1, degrees });
      }
      before = now;
      if (picture && frame % PICTURED_EVERY === 0) await picture(degrees);
    }
    for (const { name, frame, degrees } of found) {
      const eased = easing.slice(frame, frame + EASED_WITHIN + 1).some((shown) => shown.has(name));
      switches.set(name, [...(switches.get(name) ?? []), { degrees, eased }]);
    }
  } finally {
    holdCutFades(true);
    faceCamera(from);
  }
  return switches;
}

/** A line of what a slow turn read: each slice that switched, where, and those at once marked. */
export function slowTurnLine(where: string, turn: SlowTurn): string {
  const each = [...turn].map(([name, at]) => {
    const where = at.map((one) => `${one.degrees}${one.eased ? '' : ' at once'}`);
    return `${name} ${at.length} (at ${where.join(', ')} degrees)`;
  });
  return `${where}, turned slowly once round: ${each.join('; ') || 'no slice switched'}`;
}

/** The slices that switched more often than once each way in a slow turn, or switched at once. */
export function flickered(turn: SlowTurn): string[] {
  const often = [...turn]
    .filter(([, at]) => at.length > SWITCHES_MOST)
    .map(([name, at]) => `${name} ${at.length} times`);
  const popped = [...turn].filter(([, at]) => at.some((one) => !one.eased)).map(([name]) => `${name} at once`);
  return [...often, ...popped];
}
