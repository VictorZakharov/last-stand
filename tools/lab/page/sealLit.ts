// `lab ruinswake`'s reading of the seal's light, close on the sunken door's lock (shot 4 of the ruins' waking), as the
// key turns and the seal's rune lights: the scene's clock is held a step at a time from before the light to the shot's
// last frame, and each frame read. The light must rise with the rune (`STEP_MOST`, the most the frame's lightness may
// move in a step), the door's carving must stay as it was in the dark (`RELIEF_LEAST`, how far neighbouring pixels
// differ as a share of the frame's own light) and the rune stand out from the door (`RUNE_LEAST`, how much lighter it
// makes the stone it lies on, drawn shown and hidden). On at full at once and half a metre off, the light turned the
// whole door flat teal between two frames, and the rune was lost in it (from the owner, of a clip of the scene: "is
// this a bug ?").
import type { Mesh } from '../../../src/engine/api/index.ts';
import * as wake from '../../../src/game/ruinsWake';
import { holdWake, SHOTS } from '../../../src/game/ruinsWake';
import { RUINS_WAKE } from '../../../src/world/trials/stairWake';
import type { Lab, Pictured } from './lab';
import { drawFrame, pixelLight, type Canvas } from './light';

/** the shot close on the lock (its index in `SHOTS`) */
export const LOCK_SHOT = 3;
/** when it's read from (s on the song: the key in the lock, no light of the seal's yet), and the clock's step (s) */
const FROM = 10.7;
const CLOCK_STEP = 1 / 30;
/** the most the frame's mean lightness may move in one step */
const STEP_MOST = 0.02;
/** the least of the door's relief in the dark that's left with the seal lit */
const RELIEF_LEAST = 0.6;
/** the least the rune must lighten the stone under it, as a share of the stone's own light */
const RUNE_LEAST = 0.2;
/** how much lighter a pixel must be with the rune for the rune to lie on it */
const ON_RUNE = 0.02;
/** every this many pixels read, and how far apart the two a relief is read between are */
const EVERY = 3;
const APART = 6;
/** frames stepped at each moment, and before the first */
const FRAMES = 2;
const SETTLED = 60;

/** The light the game had, for the canary, where the tree has the tunable (main's side hasn't got it). */
const sealLight = (): { off: number; intensity: number; reach: number; eased: number } | undefined =>
  (wake as { SEAL_LIGHT?: { off: number; intensity: number; reach: number; eased: number } }).SEAL_LIGHT;
const AS_IT_WAS = { off: 0.5, intensity: 9, reach: 6, eased: 0 };

/** A share in words. */
const share = (part: number): string => `${(part * 100).toFixed(1)}%`;

/** A frame's mean lightness, and its relief: how far pixels `APART` differ, as a share of it. */
interface Read { light: number; relief: number }

/** A pixel's lightness (its light encoded, gamma 2.2). */
export const lightAt = (frame: Canvas, x: number, y: number): number =>
  Math.max(0, pixelLight(frame, (y * frame.width + x) * 4)) ** (1 / 2.2);

/** `frame` read. */
function readOf(frame: Canvas): Read {
  let light = 0;
  let apart = 0;
  let count = 0;
  for (let y = 0; y < frame.height - APART; y += EVERY) {
    for (let x = 0; x < frame.width - APART; x += EVERY) {
      const here = lightAt(frame, x, y);
      light += here;
      apart += Math.abs(here - lightAt(frame, x + APART, y)) + Math.abs(here - lightAt(frame, x, y + APART));
      count++;
    }
  }
  return { light: light / count, relief: apart / 2 / light };
}

/** The seal's rune on the door, where the key goes in. */
export function sealNode(): Mesh {
  let found: Mesh | null = null;
  RUINS_WAKE.stair?.wake.leaves[0].parent?.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.material === RUINS_WAKE.stair!.wake.seal) found = mesh;
  });
  if (!found) throw new Error('lab: ruinswake: no seal on the sunken door');
  return found;
}

/** The frame drawn with `node` shown or hidden (the engine shows `visible` a frame late, so the second is read). */
function drawnWith(lab: Lab, node: Mesh, shown: boolean): Canvas {
  node.visible = shown;
  drawFrame(lab);
  return drawFrame(lab);
}

/** How much lighter the rune makes the stone it lies on, as a share of the stone's own light (0: not seen at all). */
function runeStandsOut(lab: Lab): number {
  const node = sealNode();
  const without = drawnWith(lab, node, false);
  const lit = drawnWith(lab, node, true);
  let gained = 0;
  let stone = 0;
  for (let y = 0; y < lit.height; y += EVERY) {
    for (let x = 0; x < lit.width; x += EVERY) {
      const under = lightAt(without, x, y);
      const gain = lightAt(lit, x, y) - under;
      if (gain < ON_RUNE) continue;
      gained += gain;
      stone += under;
    }
  }
  return stone > 0 ? gained / stone : 0;
}

/** The scene stepped through the seal's lighting and judged, its last frame pictured. */
export async function sealCheck(lab: Lab, lines: string[], problems: string[]): Promise<Pictured> {
  const last = SHOTS[LOCK_SHOT + 1].at - 0.02;
  holdWake(FROM);
  await lab.step(SETTLED);
  const reads: { at: number; read: Read }[] = [];
  for (let at = FROM; at < last; at += CLOCK_STEP) {
    holdWake(at);
    await lab.step(FRAMES);
    reads.push({ at, read: readOf(drawFrame(lab)) });
  }
  let most = { at: 0, step: 0 };
  for (let i = 1; i < reads.length; i++) {
    const step = Math.abs(reads[i].read.light - reads[i - 1].read.light);
    if (step > most.step) most = { at: reads[i].at, step };
  }
  const dark = reads[0].read;
  const lit = reads[reads.length - 1].read;
  const kept = lit.relief / dark.relief;
  const rune = runeStandsOut(lab);
  lines.push(`  the seal: lightness ${dark.light.toFixed(3)} to ${lit.light.toFixed(3)}, at most `
    + `${most.step.toFixed(3)} in a frame (${most.at.toFixed(2)} s); ${share(kept)} of the door's relief `
    + `kept; the rune ${share(rune)} lighter than the stone`);
  if (most.step > STEP_MOST) {
    problems.push(`the seal: the frame's light jumps by ${most.step.toFixed(3)} at ${most.at.toFixed(2)} s`);
  }
  if (kept < RELIEF_LEAST) problems.push(`the seal: ${share(kept)} of the door's relief left in its light`);
  if (rune < RUNE_LEAST) problems.push(`the seal: its rune only ${share(rune)} lighter than the stone it lies on`);
  return lab.screen('ruinswake-seal', [`${last.toFixed(1)} s: the seal's rune lit, the key turned`]);
}

/** what the canary must be found by, and the words of the problem that finds it */
const PLANTED = [
  ['its jump', 'light jumps'], ['the carving lost', 'relief left'], ['the rune lost', 'its rune'],
] as const;

/** The seal lit as it was, all at once and half a metre off: each of the three readings must find it. */
export async function sealCanary(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const light = sealLight();
  if (!light) throw new Error('lab: ruinswake: this tree has no SEAL_LIGHT to plant the canary in');
  const now = { ...light };
  const wrong: string[] = [];
  Object.assign(light, AS_IT_WAS);
  try {
    await sealCheck(lab, lines, wrong);
  } finally {
    Object.assign(light, now);
  }
  for (const [what, says] of PLANTED) {
    const caught = wrong.some((problem) => problem.includes(says));
    lines.push(`canary: the seal lit at once, ${what}: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push(`canary missed: the seal lit at once, ${what}`);
  }
}
