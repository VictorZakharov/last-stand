// `lab coop --scenarios castle`'s read of Highwarden's minimap (node/coopCastleMap.mjs judges it): what this game's
// map shows at a spot of the place, read off the frame by its colours: a partner's arrow, the dimmer one of a
// partner on another floor, the mark at the way to a partner in another place, a ping.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { ping } from '../../../src/game/ping';
import { villageMapOpen } from '../../../src/ui/villageMap';
import { standAt } from '../../../src/world/ground';
import { changedPixels } from './changedPixels';
import { onMinimap } from './coopPing';
import type { Lab } from './lab';
import { drawNow } from './light';
import { readOpaque } from './pixels';

/** A spot of a place, x and z (m). */
type XZ = [number, number];

/** how far round a spot is read (css px): an arrow's or a mark's half width */
const ROUND = 9;
/** a partner's arrow and his mark at a way, and his arrow on another floor (`minimapGpu.ts`), and how far off one a
 *  pixel's channels may be together */
const SHOWN = { bright: [106, 184, 255], dim: [63, 109, 153] } as const;
const ALIKE = 40;

/** What a spot of the map shows: its pixels of a partner's colour, and of the dimmer one. */
export interface CastleMapSpot { bright: number; dim: number }

/** the last picture of a spot kept, to tell whether it changed */
let kept: ImageData | null = null;

/** The frame round the map's point over `at`. */
function roundSpot(at: XZ): ImageData {
  const point = onMinimap(at);
  if (!point) throw new Error('lab: coop castle: no minimap drawn');
  return readOpaque({ left: point[0] - ROUND, top: point[1] - ROUND, width: 2 * ROUND, height: 2 * ROUND });
}

/** How many of `image`'s pixels are of `colour`. */
function pixelsOf(image: ImageData, colour: readonly number[]): number {
  let count = 0;
  for (let at = 0; at < image.data.length; at += 4) {
    const off = colour.reduce((sum, channel, nth) => sum + Math.abs(image.data[at + nth] - channel), 0);
    if (off < ALIKE) count++;
  }
  return count;
}

/** This game's hero stood at `at` on the floor `floor` m up. */
export function coopCastleMapStand(_lab: Lab, { at, floor }: { at: XZ; floor: number }): void {
  standAt(floor);
  G.player.place(new Vec3(at[0], floor, at[1]), 0);
  G.player.walkTo = null;
}

/** What this game's map shows at each of `spots`. (Drawn here: the engine's canvas is empty once its task is over.) */
export function coopCastleMapSeen(lab: Lab, { spots }: { spots: XZ[] }): CastleMapSpot[] {
  drawNow(lab);
  return spots.map((at) => {
    const image = roundSpot(at);
    return { bright: pixelsOf(image, SHOWN.bright), dim: pixelsOf(image, SHOWN.dim) };
  });
}

/** The key `code` pressed and let go on this game, for its next frame. */
export const coopMapKey = (lab: Lab, { code }: { code: string }): Promise<void> => lab.press(code);

/** Whether this game's large map lies open, and who it says is in the keep. */
export function coopLargeMapSeen(): { open: boolean; inside: string } {
  const flat = !!document.querySelector('#vmap.flat:not(.hidden)');
  const inside = document.querySelector<HTMLElement>('#vmap .vm-name.occupied .vm-inside');
  return { open: villageMapOpen() && flat, inside: inside?.hidden ? '' : inside?.textContent ?? '' };
}

/** This game's hero pings `at`. */
export function coopCastleMapPing(_lab: Lab, { at }: { at: XZ }): boolean {
  return ping({ k: 'spot', x: at[0], z: at[1] });
}

/** The map round `at` kept, or how many of its pixels have changed since it was. */
export function coopCastleMapChanged(lab: Lab, { at, keep }: { at: XZ; keep: boolean }): number {
  drawNow(lab);
  const now = roundSpot(at);
  const before = keep ? now : kept;
  if (!before) throw new Error('lab: coop castle: no picture of the map kept');
  kept = now;
  return changedPixels(before, now);
}
