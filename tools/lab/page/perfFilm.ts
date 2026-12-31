// `perf --coming --film n`: the crowd round the hero once it has closed in, pictured frame after frame at the game's
// own zoom as the player sees it, a box round him, and how much of it blinks: a pixel lit up from one frame to the
// next and back down again within `BLINK_FRAMES` (from play: "when enemies are swarming around player, it flickers
// lots... in the center").
import { Vec3 } from './sceneApi.ts';
import type { Clip, Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { holdZoom } from '../../../src/core/renderer';
import { readOpaque } from './pixels';

/** the box round the hero pictured (css px) */
const FILM_BOX = { width: 640, height: 400 };
/** a pixel's brightness change (of 255) that counts as lighting up or going down */
const BLINK_STEP = 40;
/** a blink: up and back down again within this many frames */
const BLINK_FRAMES = 3;
/** frames read for the blinks after the pictures (a picture is 1 frame, the read a frame each) */
const READ_FRAMES = 60;

/** Recording of the crowd after it reaches the hero. */
export interface Film {
  moments: Pictured[];
  lines: string[];
}

/** The box round the hero's middle as the player sees it. */
function boxRoundHero(): Clip {
  const hero = G.player;
  const middle = new Vec3(hero.pos.x, hero.pos.y + 1, hero.pos.z).project(G.camera);
  const x = (middle.x + 1) / 2 * window.innerWidth - FILM_BOX.width / 2;
  const y = (1 - middle.y) / 2 * window.innerHeight - FILM_BOX.height / 2;
  const left = Math.min(Math.max(0, x), window.innerWidth - FILM_BOX.width);
  const top = Math.min(Math.max(0, y), window.innerHeight - FILM_BOX.height);
  return { x: left, y: top, ...FILM_BOX };
}

/** Each pixel's brightness (0 to 255) of the box round the hero, read in the task that drew the frame. */
function brightnessRoundHero(): Uint8Array {
  const box = boxRoundHero();
  const image = readOpaque({ left: box.x, top: box.y, width: box.width, height: box.height });
  const out = new Uint8Array(image.data.length / 4);
  for (let pixel = 0; pixel < out.length; pixel++) {
    const at = pixel * 4;
    out[pixel] = Math.round(0.2126 * image.data[at] + 0.7152 * image.data[at + 1] + 0.0722 * image.data[at + 2]);
  }
  return out;
}

/** How many pixel blinks a run of frames holds: a pixel up by `BLINK_STEP` and down by as much within
 *  `BLINK_FRAMES` frames (or down and back up), counted once per frame it starts at. */
export function blinksIn(frames: readonly Uint8Array[]): number {
  let blinks = 0;
  for (let start = 0; start + 2 < frames.length; start++) {
    const before = frames[start];
    for (let pixel = 0; pixel < before.length; pixel++) {
      const from = before[pixel];
      const next = frames[start + 1][pixel];
      const rise = next - from;
      if (Math.abs(rise) < BLINK_STEP) continue;
      for (let back = start + 2; back < Math.min(frames.length, start + 1 + BLINK_FRAMES); back++) {
        if (Math.abs(frames[back][pixel] - from) < BLINK_STEP / 2) {
          blinks++;
          break;
        }
      }
    }
  }
  return blinks;
}

/** `frames` frames round the hero at the game's own zoom, a picture each, then `READ_FRAMES` read for their blinks;
 *  the zoom held before put back after. */
export async function filmRoundHero(lab: Lab, frames: number, zoomHeld: number): Promise<Film> {
  holdZoom({ least: 1, most: 1 });
  await lab.step(2);
  const moments: Pictured[] = [];
  const read: Uint8Array[] = [];
  try {
    for (let frame = 0; frame < frames; frame++) {
      moments.push(await lab.screen(`round the hero, frame ${frame + 1}`, [`the game's own zoom`], boxRoundHero()));
      await lab.step(1);
    }
    for (let frame = 0; frame < READ_FRAMES; frame++) {
      await lab.step(1);
      read.push(brightnessRoundHero());
    }
  } finally {
    holdZoom({ least: zoomHeld, most: zoomHeld });
  }
  const pixels = read[0]?.length ?? 1;
  const perFrame = blinksIn(read) / Math.max(1, read.length - 2) / pixels;
  const lines = [`round the hero, ${READ_FRAMES} frames: ${(perFrame * 100).toFixed(2)}% of its pixels blink `
    + `a frame (up or down by ${BLINK_STEP} of 255 and back within ${BLINK_FRAMES} frames)`];
  return { moments, lines };
}
