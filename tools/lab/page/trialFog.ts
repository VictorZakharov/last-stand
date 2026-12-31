// `lab trialtunnel`'s fog: the chamber's fog of what he can't see from above (`src/world/trials/chamberSight.ts`),
// what he can't see hidden whole, black (from play: "can we use fog of war from village? except here we cannot show
// outside of it... would ruin the surprise"; from the steps' head he saw the waterfall and most of the cave). At the
// steps' head, from above, the fog's own answer is read at a few spots: the floor just out of the mouth, which he
// sees, and the waterfall's foot and the side walls' feet, which he can't (the wall straight across from the mouth he
// does see, and from the foot of the steps most of the cave); and the frame round each spot the fog hides that's on
// screen must be black. Its canary (`--canary fog`) takes the room's sight
// away, the village's fog then told in its place: the far spots seen, or drawn.
import type { Lab } from './lab';
import { Vec3 } from './sceneApi.ts';
import { canvasSize, drawFrame, pixelLight, type CanvasBox } from './light';
import { hiddenFromEye } from './trialSightline';
import { G } from '../../../src/state';
import { SIGHT, seenShareAt } from '../../../src/core/sight';
import { cavernReach, TUNNEL } from '../../../src/world/trials/shape';
import type { Room } from '../../../src/world/rooms';

/** A spot the fog is read at: its name, where (x, z), and whether he must see it. */
interface Spot { name: string; x: number; z: number; seen: boolean }

/** A spot's reading: how much of it the fog says he sees, and the frame's light round it (null: off screen, or
 *  hidden behind something drawn: `hiddenFromEye`). */
export interface FogRead { spot: Spot; share: number; light: number | null }

/** the waterfall's way round (walls.ts' `FALL.at`) and how far in from the cavern's foot its spot stands (m) */
const FALL_AT = -2.13;
const IN_FROM_FOOT = 2;
/** a share the fog must give a spot he sees at the least, and one he can't at the most */
const SEEN_LEAST = 0.5;
/** Largest tolerated visible share of a region hidden by fog. */
export const UNSEEN_MOST = 0.05;
/** the most light the frame may have round a spot he can't see (linear; the room's background is some 0.003) */
export const DARK_MOST = 0.01;
/** the box read round a spot, a share of the frame's height either side */
const BOX = 0.02;

/** A spot at the cavern's foot `a` round, a little in from it. */
function footSpot(name: string, a: number): Spot {
  const r = cavernReach(a) - IN_FROM_FOOT;
  return { name, x: Math.sin(a) * r, z: Math.cos(a) * r, seen: false };
}

/** The spots: the floor just out of the mouth, the waterfall's foot, the side walls' feet. */
function spots(): Spot[] {
  return [
    { name: 'the floor out of the mouth', x: 0, z: TUNNEL.mouth - 2, seen: true },
    footSpot("the waterfall's foot", FALL_AT),
    footSpot("the west wall's foot", -Math.PI / 2),
    footSpot("the east wall's foot", Math.PI / 2),
  ];
}

/** The frame's mean light in a box round a point on the floor, or null where it's off screen or hidden. */
function lightRound(lab: Lab, room: Room, x: number, z: number): number | null {
  const place = new Vec3(x, 0, z);
  const ndc = place.clone().project(G.camera);
  if (ndc.z > 1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null;
  if (hiddenFromEye(room, place, (atX, atZ) => seenShareAt(atX, atZ) > UNSEEN_MOST)) return null;
  const { width, height } = canvasSize();
  const half = Math.max(1, Math.round(BOX * height));
  // (the canvas reads from its bottom row up)
  const column = Math.round(((ndc.x + 1) / 2) * width);
  const row = Math.round(((ndc.y + 1) / 2) * height);
  const left = Math.max(0, column - half), bottom = Math.max(0, row - half);
  const box: CanvasBox = {
    left,
    bottom,
    width: Math.min(width, column + half) - left,
    height: Math.min(height, row + half) - bottom,
  };
  const canvas = drawFrame(lab, box);
  let sum = 0;
  const count = canvas.width * canvas.height;
  for (let at = 0; at < count; at++) sum += pixelLight(canvas, at * 4);
  return count ? sum / count : null;
}

/** the frames the fog is given to settle after the room's sight is taken away (it eases over a few) */
const SETTLE_FRAMES = 30;

/** The fog read at every spot, the room's sight taken away first where the canary asks (and frames stepped, as the
 *  village tells the sight as it steps). */
export async function fogRead(lab: Lab, room: Room, canary: boolean): Promise<FogRead[]> {
  const kept = room.sight;
  if (canary) {
    room.sight = undefined;
    await lab.step(SETTLE_FRAMES);
  }
  try {
    return spots().map((spot) => {
      const share = seenShareAt(spot.x, spot.z);
      return { spot, share, light: spot.seen ? null : lightRound(lab, room, spot.x, spot.z) };
    });
  } finally {
    room.sight = kept;
    if (canary) await lab.step(SETTLE_FRAMES);
  }
}

/** Whether the room's sight is told now: the fog hides whole (a commit with no such fog, an A/B's other side: no). */
export const fogHides = (): boolean => (SIGHT as { uSightHides?: { value: number } }).uSightHides?.value === 1;

/** What's wrong with a reading, or null. */
export function fogWrong(read: FogRead): string | null {
  const { spot, share, light } = read;
  if (spot.seen && share < SEEN_LEAST) return `saw ${(share * 100).toFixed(0)}% of ${spot.name}, which he sees`;
  if (!spot.seen && share > UNSEEN_MOST) return `saw ${(share * 100).toFixed(0)}% of ${spot.name}, which he can't`;
  if (!spot.seen && light !== null && light > DARK_MOST) {
    return `drew ${spot.name}, which he can't see, at ${light.toFixed(3)} of white (at most ${DARK_MOST})`;
  }
  return null;
}

/** A reading's line. */
export function fogLine(read: FogRead): string {
  const shown = read.light === null ? '' : `, the frame round it ${read.light.toFixed(3)}`;
  return `${read.spot.name}: ${(read.share * 100).toFixed(0)}% seen${shown}`;
}
