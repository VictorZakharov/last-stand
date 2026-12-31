// The places `lab sparkle` walks (`sparkle.ts`) and the walks in each: every house's room, the village's square by
// night and by day, and both battlegrounds. In a room the hero stands at its middle and strafes facing each of its four
// walls through the eyes (Odo's shop has its three walks along the shelves behind his counter as well, where the
// sparkle was first seen); out of doors he strafes facing each of four ways, through the eyes and over the shoulder,
// from the square's spot or the spot the fight's set-up stands him on. A strafe is centred on its stand: the camera
// is moved back half its length before it starts.
import { G } from '../../../src/state';
import type { Node } from './sceneApi.ts';
import type { Lab } from './lab';
import type { BiomeId } from '../../../src/data/biomes';
import type { RoomId } from '../../../src/data/houses';
import { standIn } from './light';
import { VILLAGE_SPOT } from './draws';
import { builtRoom } from './roomFrame';

/** each walk's frames, and how far the camera goes a frame (m): a walk's pace at 60 frames a second */
export const WALK_FRAMES = 90;
/** Step size along each highlight inspection path. */
export const WALK_STEP = 0.04;
/** how far back a strafe starts, so that it passes its stand at its middle (m) */
const HALF_STRAFE = (WALK_FRAMES * WALK_STEP) / 2;
/** the hours the village is lit for: the lamps and candles lit, and the sun high */
const NIGHT = 0;
const DAY = 13;

/** Where the hero stands for a walk, which way he faces (rad, 0 is +z) and the way the camera goes each frame in its
 *  own frame (x right, z back), from `lead` m back along it. `at` is in the place's own frame (a room's middle is its
 *  origin), or none: where the place's set-up stood him. */
export interface Walk {
  label: string;
  view: 'first' | 'third';
  at?: readonly [number, number];
  facing: number;
  way: readonly [number, number, number];
  lead: number;
}

/** What a place is: a house's room, the village's square or a battleground, and the hour it's lit for. */
export type Scene =
  | { kind: 'room'; room: RoomId; hour: number }
  | { kind: 'square'; hour: number }
  | { kind: 'biome'; biome: BiomeId };

/** A place walked, and its walks. */
export interface Place {
  label: string;
  scene: Scene;
  walks: readonly Walk[];
}

/** the four ways a stand's strafes face: +z, +x, -z, -x */
const FOUR_WAYS = [0, Math.PI / 2, Math.PI, Math.PI * 3 / 2];

/** The four strafes from a stand in `view`, each facing one of the four ways. */
function strafesAround(view: Walk['view'], at?: readonly [number, number]): Walk[] {
  const seen = view === 'first' ? 'eyes' : 'shoulder';
  return FOUR_WAYS.map((facing) => {
    const degrees = Math.round(facing * 180 / Math.PI);
    return { label: `${seen}-strafe-${degrees}`, view, at, facing, way: [1, 0, 0], lead: HALF_STRAFE };
  });
}

/** Odo's shelves behind his counter (π faces -z, where the counter stands across the back at z -2.25): strafing along
 *  them and walking toward them through the eyes, and strafing along them over the shoulder. */
const ALONG_ODOS_SHELVES: readonly Walk[] = [
  { label: 'eyes-strafe', view: 'first', at: [-1.2, -1.75], facing: Math.PI, way: [1, 0, 0], lead: 0 },
  { label: 'eyes-walk', view: 'first', at: [-0.4, 1.6], facing: Math.PI, way: [0, 0, -1], lead: 0 },
  { label: 'shoulder-strafe', view: 'third', at: [1.8, -1.7], facing: Math.PI, way: [-1, 0, 0], lead: 0 },
];

/** A house's room, at night: the strafes from its middle through the eyes. */
function room(id: RoomId, more: readonly Walk[] = []): Place {
  const walks = [...more, ...strafesAround('first', [0, 0])];
  return { label: id, scene: { kind: 'room', room: id, hour: NIGHT }, walks };
}

/** Out of doors: the strafes from the stand through the eyes and over the shoulder. */
function outdoors(label: string, scene: Scene, at?: readonly [number, number]): Place {
  return { label, scene, walks: [...strafesAround('first', at), ...strafesAround('third', at)] };
}

/** every place walked, by its label */
export const PLACES: readonly Place[] = [
  room('merchant', ALONG_ODOS_SHELVES),
  room('library'),
  room('records'),
  room('tavern'),
  outdoors('square-night', { kind: 'square', hour: NIGHT }, VILLAGE_SPOT),
  outdoors('square-day', { kind: 'square', hour: DAY }, VILLAGE_SPOT),
  outdoors('forest', { kind: 'biome', biome: 'forest' }),
  outdoors('crypt', { kind: 'biome', biome: 'crypt' }),
];

/** The labels of the places, as `--places` takes them. */
export const PLACE_LABELS = PLACES.map((place) => place.label);

/** The hero stood in `scene` (its room opened, its hour held), the game settled. */
export async function openPlace(lab: Lab, scene: Scene): Promise<void> {
  if (scene.kind === 'biome') {
    await standIn(lab, { biome: scene.biome, view: 'third', facing: 0, fresh: true });
    return;
  }
  const room = scene.kind === 'room' ? scene.room : undefined;
  await standIn(lab, { biome: G.arena.biome, view: 'first', facing: 0, village: { hour: scene.hour, room } });
}

/** The group `scene`'s glossy things are read in, its matrices up to date. */
export function groupOf(scene: Scene): Node {
  const group = scene.kind === 'room'
    ? builtRoom(scene.room).group
    : G.arena.groupOf(scene.kind === 'square' ? 'village' : scene.biome);
  group.updateMatrixWorld(true);
  return group;
}
