// `lab versusviews`' read of the screen's middle over a played foe's shoulder: how much of a box round the crosshair
// the foe covers, from the frame drawn with it against the frame drawn without it (from the owner, on the Elder
// Thornheart filling the view: "in 3rd person should be more to the left, so I can see anything in center"). Its
// canary frames every foe as a hero is framed (`SHOULDER_FRAMING`), which left the bosses over the middle.
import { SHOULDER_FRAMING } from '../../../src/core/renderer';
import type { Enemy } from '../../../src/entities/enemy';
import { drawFrame, type Canvas } from './light';
import type { Lab } from './lab';

/** the box round the crosshair read (shares of the frame's width and height, about its middle) */
const MIDDLE = { wide: 0.12, high: 0.24 } as const;
/** how far a pixel's channels may differ and still be the same pixel (of white): a body hidden changes its pixels
 *  far more, but its own lights hidden change the ground round it too (the Deepstone's lanterns: 15.5% of a clear
 *  middle read covered at 0.02) */
const SAME = 0.08;
/** the most of the middle a foe played over the shoulder may cover */
export const MIDDLE_MOST = 0.15;

/** Whether pixel `i` of two frames differs past `SAME` in any channel. */
function differs(a: Float32Array, b: Float32Array, i: number): boolean {
  return Math.abs(a[i] - b[i]) > SAME || Math.abs(a[i + 1] - b[i + 1]) > SAME || Math.abs(a[i + 2] - b[i + 2]) > SAME;
}

/** The share of the middle's box where two frames differ. */
function middleDiffers(shown: Canvas, hidden: Canvas): number {
  const wide = Math.round(shown.width * MIDDLE.wide);
  const high = Math.round(shown.height * MIDDLE.high);
  const left = Math.round((shown.width - wide) / 2);
  const bottom = Math.round((shown.height - high) / 2);
  let covered = 0;
  for (let y = bottom; y < bottom + high; y++) {
    for (let x = left; x < left + wide; x++) {
      if (differs(shown.pixels, hidden.pixels, (y * shown.width + x) * 4)) covered++;
    }
  }
  return covered / Math.max(1, wide * high);
}

/** A frame drawn after `foe` is shown or hidden (the engine shows a mesh's `visible` a frame late: drawn twice). */
function drawnWith(lab: Lab, foe: Enemy, shown: boolean): Canvas {
  foe.obj.visible = shown;
  drawFrame(lab);
  return drawFrame(lab);
}

/** The share of the screen's middle foe `foe` covers as the camera stands now. */
export function middleCovered(lab: Lab, foe: Enemy): number {
  const hidden = drawnWith(lab, foe, false);
  const shown = drawnWith(lab, foe, true);
  return middleDiffers(shown, hidden);
}

/** what the canary changes, to put back */
const framed = { ...SHOULDER_FRAMING };

/** The canary on (`on`): every foe framed over its shoulder as a hero is (or the game's framing back). */
export function frameAsHero(on: boolean): void {
  if (!on) {
    Object.assign(SHOULDER_FRAMING, framed);
    return;
  }
  SHOULDER_FRAMING.past = 0;
  SHOULDER_FRAMING.more = 0;
  SHOULDER_FRAMING.heroHeight = 1e6;
}
