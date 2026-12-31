// What `lab ruinswake` and `lab chamberwake` read of each cutscene shot's frame (round 23, Kenneth: "Some odd shots
// as well"): its light as the eye takes it (the mean of each pixel's light as encoded, about its lightness: the mean
// of the light itself is the few bright pixels', and a frame near black with a lit lantern read as bright as a lit
// one), held to a floor (`LEAST_LIGHT`: the arc from the dormant gloom to past its own is kept, but no shot may be
// near black), and its subject seen: the frame drawn with the subject (the hero, the key) shown against hidden, the
// share of the frame it changes at least its `least` (a hero tiny in a wide, behind a rock or off the frame changes
// next to nothing). The engine shows a mesh's `visible` a frame late, so each side is drawn
// twice and the second read.
import type { Lab } from './lab';
import type { Node } from '../../../src/engine/api/index.ts';
import { drawFrame, pixelLight, type Canvas } from './light';
import { G } from '../../../src/state';
import { darkenFrame } from '../../../src/core/renderer';
import { SHOTS_HELD } from '../../../src/game/shotsHeld';

/** the least lightness a shot's frame may have (the mean of its pixels' light encoded, a share of white) */
export const LEAST_LIGHT = 0.05;
/** the least share of the frame a shot's subject must change (shown against hidden): the hero, the key */
export const LEAST_SEEN = { hero: 0.008, key: 0.004 } as const;
/** how far a pixel's light must change to count as the subject's (linear) */
const CHANGED = 0.004;
/** every this many pixels read, across and down */
const STEP = 3;

/** What a shot is of, to be seen in it. */
export interface ShotSubject {
  /** its name in the lines */
  name: string;
  /** what's hidden to read it */
  node: Node;
  /** the least share of the frame it must change */
  least: number;
}

/** A shot's frame as read. */
export interface ShotFrame {
  light: number;
  /** the share its subject changes, or null with none */
  seen: number | null;
}

/** The frame drawn twice and read (the engine shows `visible` a frame late). */
function settled(lab: Lab): Canvas {
  drawFrame(lab);
  return drawFrame(lab);
}

/** The share of the frame where `one` and `other` differ by `CHANGED` or more. */
function changedShare(one: Canvas, other: Canvas): number {
  let changed = 0;
  let read = 0;
  for (let y = 0; y < one.height; y += STEP) {
    for (let x = 0; x < one.width; x += STEP) {
      const at = (y * one.width + x) * 4;
      if (Math.abs(pixelLight(one, at) - pixelLight(other, at)) >= CHANGED) changed++;
      read++;
    }
  }
  return changed / read;
}

/** The mean lightness of a frame (each pixel's light encoded again, gamma 2.2). */
function lightness(frame: Canvas): number {
  let sum = 0;
  let read = 0;
  for (let y = 0; y < frame.height; y += STEP) {
    for (let x = 0; x < frame.width; x += STEP) {
      sum += Math.max(0, pixelLight(frame, (y * frame.width + x) * 4)) ** (1 / 2.2);
      read++;
    }
  }
  return sum / read;
}

/** The shot on screen now, read: its light, and its subject's share of the frame. */
export function shotFrame(lab: Lab, subject: ShotSubject | null): ShotFrame {
  const shown = settled(lab);
  const light = lightness(shown);
  if (!subject) return { light, seen: null };
  const was = subject.node.visible;
  subject.node.visible = false;
  let hidden: Canvas;
  try {
    hidden = settled(lab);
  } finally {
    subject.node.visible = was;
  }
  settled(lab);
  return { light, seen: changedShare(shown, hidden) };
}

/** A shot's frame in a line. */
export function shotFrameSaid(frame: ShotFrame, subject: ShotSubject | null): string {
  const light = `lightness ${frame.light.toFixed(3)}`;
  if (frame.seen === null || !subject) return light;
  return `${light}, ${subject.name} ${(frame.seen * 100).toFixed(1)}% of the frame`;
}

/** What's wrong with a shot's frame, if anything. */
export function shotFrameWrong(k: number, frame: ShotFrame, subject: ShotSubject | null): string[] {
  const wrong: string[] = [];
  if (frame.light < LEAST_LIGHT) wrong.push(`shot ${k + 1} is near black (lightness ${frame.light.toFixed(3)})`);
  if (subject && frame.seen !== null && frame.seen < subject.least) {
    wrong.push(`shot ${k + 1}: ${subject.name} is ${(frame.seen * 100).toFixed(2)}% of the frame`);
  }
  return wrong;
}

/** how far the dark canary darkens the frame to black */
const CANARY_DARK = 0.85;
/** frames a shot is given to settle in the canary */
const CANARY_SETTLE = 30;

/** A shot to read: its index, how it's held at its middle, and its subject. */
export interface ShotToRead {
  k: number;
  hold(): void;
  subject: ShotSubject | null;
}

/** The shots read with `plant` in place: how many read wrong. */
async function wrongWith(lab: Lab, shots: readonly ShotToRead[], plant: (on: boolean) => void): Promise<number> {
  let wrong = 0;
  plant(true);
  try {
    for (const shot of shots) {
      shot.hold();
      await lab.step(CANARY_SETTLE);
      if (shotFrameWrong(shot.k, shotFrame(lab, shot.subject), shot.subject).length) wrong++;
    }
  } finally {
    plant(false);
  }
  return wrong;
}

/** The shot frames' canary: every camera turned away from its subject (`SHOTS_HELD.away`), and the frame darkened
 *  near black; each must read wrong in some shot. */
export async function shotFramesCanary(
  lab: Lab,
  shots: readonly ShotToRead[],
  lines: string[],
  problems: string[]
): Promise<void> {
  const seen = shots.filter(shot => shot.subject);
  const away = await wrongWith(lab, seen, on => {
    SHOTS_HELD.away = on;
  });
  const dark = await wrongWith(lab, shots, on => darkenFrame(on ? CANARY_DARK : 0));
  lines.push(
    `canary: every camera turned away: ${away} of ${seen.length} shot(s) wrong, ` +
      `${away ? 'caught' : 'missed'}; the frame darkened: ${dark} of ${shots.length} wrong, ` +
      `${dark ? 'caught' : 'missed'}`
  );
  if (!away) problems.push('canary: shots turned away from their subjects read as seeing them');
  if (!dark) problems.push('canary: shots darkened near black read as lit');
}

/** The hero as a shot's subject. */
export const heroSubject = (): ShotSubject => ({ name: 'the hero', node: G.player.model.root, least: LEAST_SEEN.hero });
