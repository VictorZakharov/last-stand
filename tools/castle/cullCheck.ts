// `npm run castle -- culls`: the ward's frames with what its walls hide left out, or the keep's with what no doorway
// shows, held to the same frames drawn whole.
import { UPPER } from '../../src/data/castleKeep';
import {
  byWall, COURT, fromWalls, groundAt, POSTERN_AT, STRETCHES, WALLS, within,
} from '../../src/data/castlePlan';
import { RUST } from '../../src/engine';
import { ROOF_LEVELS, upperAt } from '../../src/data/castleRoof';
import { leftOut } from '../../src/world/castle/leftOut';
import { holdCullsOff } from '../../src/world/culls';
import { shutOpenings } from '../../src/world/doorCones';
import { isBuilt } from '../../src/world/castle/wardWays';
import { PLACES, type PlaceId } from './places';
import type { FloorPlan } from '../../src/data/castlePlans';
import type { View } from './views';

/** The studio's camera: a view by its name, its frame's pixels, and pixels as a picture's data URL. */
export interface Eye {
  viewOf(name: string): View;
  look(view: View): Promise<ImageData>;
  pictured(image: ImageData): string;
}
/** What the check says: each view's saving, what's wrong, and the frames at fault, by name. */
export interface Culled { measured: string[]; faults: string[]; pictures: Record<string, string> }

/** A frame that holds still, and what it was drawn with. */
export interface Settled { image: ImageData; triangles: number; draws: number }

/** `view` drawn till two frames in a row are alike: the engine's light eases in over some frames once the eye jumps. */
export async function settledFrame(look: Eye['look'], view: View): Promise<Settled> {
  let last = await look(view);
  for (let k = 0; k < STILL_MOST; k++) {
    const next = await look(view);
    const apart = framesApart(last.data, next.data);
    last = next;
    if (apart <= CULL_PIXELS) break;
  }
  const { triangles, draws } = RUST.bridge!.stats;
  return { image: last, triangles, draws };
}

/** The frames culled (roomSight.ts) held to the same frames drawn whole: from every view, and from a walk of the eye
 *  through the place, turning. Each view's saving in a line, and where a pixel differs. */
export async function cullCheck(names: string[], place: PlaceId, { look, viewOf, pictured }: Eye): Promise<Culled> {
  const pictures: Record<string, string> = {};
  const measured: string[] = [];
  const faults: string[] = [];
  const asked = names.map((name) => ({ name, view: viewOf(name) }));
  const { plan, through: shown } = PLACES[place];
  const stands = asked.length ? asked : plan ? sightStands(plan) : wardStands();
  const seen = (view: View): Promise<Settled> => settledFrame(look, view);
  let [kept, whole] = [0, 0];
  for (const { name, view } of stands) {
    const cut = await seen(view);
    const out = leftOut.join(', ');
    holdCullsOff(true);
    const all = await seen(view);
    holdCullsOff(false);
    const wrong = framesApart(all.image.data, cut.image.data);
    kept += cut.triangles;
    whole += all.triangles;
    if (names.length) {
      const triangles = `${cut.triangles} of ${all.triangles} triangles`;
      measured.push(`${name}: ${cut.draws} of ${all.draws} draws, ${triangles}, without ${out}`);
    }
    if (wrong <= CULL_PIXELS) continue;
    faults.push(`${wrong} pixels differ from ${name}, without ${out}`);
    if (faults.length <= FAULTS_SHOWN) {
      pictures[`culls-${faults.length}-culled`] = pictured(cut.image);
      pictures[`culls-${faults.length}-whole`] = pictured(all.image);
    }
  }
  // (the canary: every doorway taken for shut, the rooms seen from the hall, or the garden through its postern, must be
  // missed)
  const through = shown ? viewOf(shown) : THROUGH_POSTERN;
  shutOpenings(true);
  const blind = await seen(through);
  shutOpenings(false);
  const sighted = await seen(through);
  if (framesApart(blind.image.data, sighted.image.data) <= CULL_PIXELS) faults.push('BLIND: its canary passed');
  measured.push(`${stands.length} stands: ${((100 * kept) / whole).toFixed(0)}% of the triangles drawn`);
  return { measured, faults, pictures };
}

/** how many of the stands at fault are pictured, culled and whole */
const FAULTS_SHOWN = 3;
/** how far apart a pixel's channels may be together, and how many pixels may be further, culled and whole */
const CULL_APART = 24, CULL_PIXELS = 4;
/** how many frames a stand is drawn at most till it holds still */
const STILL_MOST = 12;

/** How many pixels of two pictures differ by more than `most`, their channels together. */
export function framesApart(one: Uint8ClampedArray, other: Uint8ClampedArray, most = CULL_APART): number {
  let wrong = 0;
  for (let at = 0; at < one.length; at += 4) {
    let apart = 0;
    for (let channel = at; channel < at + 3; channel++) apart += Math.abs(one[channel] - other[channel]);
    if (apart > most) wrong++;
  }
  return wrong;
}

/** how near a wall of the keep they stand (m) */
const OFF_WALLS = 0.6;
/** how far behind him the camera hangs on the walls' walk (m) */
const BEHIND = 2.4;
/** where they stand, clear of the stone under the stair (m) */
const STANDS = {
  x: [-14.6, -12.4, -10, -7.9, -3, 0, 3, 7.9, 10, 12.4, 14.6],
  z: [-10.7, -8.6, -6, -3.8, -1.6, 1.6, 3.8, 6, 8.6, 10.7],
};

/** the garden from inside the ward, through the postern */
const [HITHER, BEYOND] = [within(POSTERN_AT, 0.7, 9), within(POSTERN_AT, -0.7, -11)];
const THROUGH_POSTERN: View = {
  from: [HITHER.x, COURT + 1.9, HITHER.z], to: [BEYOND.x, COURT + 1.4, BEYOND.z], fov: 50,
};
/** where they stand in the ward and in the garden (m) */
const WARD_STANDS = { x: [-26, -17, -8, 1, 9, 17, 23, 28], z: [-49, -40, -30, -22, -11, -5, 4, 11, 18] };
const GARDEN_STANDS = { x: [37.5, 42, 47, 53, 59], z: [-31, -26, -20, -14, -9] };
/** where they stand on the keep's roof: along each side of its walk and out on its two open turrets (m) */
const ROOF_STANDS: readonly (readonly [number, number])[] = [
  [-13, -41], [-3, -41], [8, -41], [15.6, -36], [15.6, -28], [14, -18.4], [2, -18], [-9, -18],
  [-15.6, -23], [-15.6, -33], [-17.4, -16.6], [17.4, -43.4],
];
/** how far off the walls the game's camera keeps, and off what's built inside them (m) */
const CLEAR = 1;

/** Stands all through the ward and the garden, the eye at the height of the views from behind him, each facing the wall
 *  between, a little to one side or the other in turn. */
function wardStands(): { name: string; view: View }[] {
  const stands: { name: string; view: View }[] = [];
  let turn = 0;
  for (const { x: xs, z: zs } of [WARD_STANDS, GARDEN_STANDS]) {
    for (const x of xs) {
      for (const z of zs) {
        const high = 1.7 + 0.9 * (turn % 3);
        const aside = 0.55 * ((turn++ % 5) - 2);
        const inWard = xs === WARD_STANDS.x;
        if (inWard && (fromWalls(x, z) < CLEAR || isBuilt(x, z, CLEAR))) continue;
        const eye = high + (inWard ? groundAt(x, z) : COURT);
        const toward = inWard ? 1 : -1;
        const to: View['to'] = [x + toward * 4 * Math.cos(aside), eye + 0.2, z + 4 * Math.sin(aside)];
        const at = [x, eye, z].map((metres) => metres.toFixed(1)).join(', ');
        const name = `${at}, turned ${((aside * 180) / Math.PI).toFixed(0)}°`;
        stands.push({ name, view: { from: [x, eye, z], to, fov: 62 } });
      }
    }
  }
  return [...stands, ...walkStands(), ...roofStands()];
}

/** Stands on the walls' walk, one a stretch, each looking over the ward and out over the land, and over the ward
 *  again from behind him, where the camera hangs out past the wall. */
function walkStands(): { name: string; view: View }[] {
  return STRETCHES.flatMap((long, nth) => [
    { facing: 0, back: 0, says: 'in' },
    { facing: Math.PI, back: 0, says: 'out' },
    { facing: 0, back: BEHIND, says: 'in, from behind him' },
  ].map(({ facing, back, says }) => {
    const { x: atX, z: atZ, turn } = byWall(nth, long * 0.5, 0.2);
    const way = turn + facing + 0.4 * ((nth % 3) - 1);
    const [x, z] = [atX - Math.sin(turn) * back, atZ - Math.cos(turn) * back];
    const eye = WALLS.walk + 1.9;
    const to: View['to'] = [x + Math.sin(way) * 4, eye - 0.5, z + Math.cos(way) * 4];
    const name = `the walk's stretch ${nth}, facing ${says}`;
    return { name, view: { from: [x, eye, z], to, fov: 62, up: true } };
  }));
}

/** Stands on the keep's roof, the eye behind him, each facing four ways: out over the walls, and along and across its
 *  slates. */
function roofStands(): { name: string; view: View }[] {
  return ROOF_STANDS.flatMap(([x, z], nth) => [0, 1, 2, 3].map((quarter) => {
    const facing = (quarter * Math.PI) / 2 + nth * 0.35;
    const eye = (upperAt(x, z) ?? ROOF_LEVELS[ROOF_LEVELS.length - 1]) + 1.9;
    const to: View['to'] = [x + Math.sin(facing) * 4, eye - 0.9, z + Math.cos(facing) * 4];
    const name = `the roof at ${x}, ${z} facing ${((facing * 180) / Math.PI % 360).toFixed(0)}°`;
    return { name, view: { from: [x, eye, z], to, fov: 62, up: true } };
  }));
}

/** Whether a room takes the camera at (x, z) of a floor, as near its walls as it comes (the small rooms' middles). */
function roomRound(plan: FloorPlan, x: number, z: number, up: boolean): boolean {
  const room = plan.roomAt(x, z, up);
  return !!room && Math.min(x - room.west, room.east - x, z - room.north, room.south - z) >= OFF_WALLS;
}

/** Stands all through a place's rooms, on each of its floors, the eye at the height of the views from behind him,
 * facing
 *  eight ways in turn from one to the next. */
function sightStands(plan: FloorPlan): { name: string; view: View }[] {
  const stands: { name: string; view: View }[] = [];
  let turn = 0;
  for (const up of plan.rooms.some((one) => one.up) ? [false, true] : [false]) {
    for (const x of STANDS.x) {
      for (const z of STANDS.z) {
        if (!roomRound(plan, x, z, up)) continue;
        const high = (up ? UPPER.top : 0) + 1.7 + 0.9 * (turn % 2);
        const facing = (turn++ * 3 * Math.PI) / 8;
        const degrees = ((facing * 180) / Math.PI % 360).toFixed(0);
        const name = `${x.toFixed(1)}, ${high.toFixed(1)}, ${z.toFixed(1)} facing ${degrees}°`;
        const to: View['to'] = [x + Math.sin(facing) * 4, high - 0.5 + 1.1 * (turn % 3), z + Math.cos(facing) * 4];
        stands.push({ name, view: { from: [x, high, z], to, fov: 62, up } });
      }
    }
  }
  return [...stands, ...wallStands(plan)];
}

/** how far either side of a wall between them the eye and he stand, and how high the eye is, over his shoulder (m) */
const EITHER_SIDE = 1.5;
const OVER_SHOULDER = 2.1;

/** Stands with an inner wall between the eye and him, each wall from both its sides: it's gone, and what's behind it
 *  seen. */
function wallStands(plan: FloorPlan): { name: string; view: View }[] {
  return plan.walls.flatMap((wall) => [-1, 1].map((side) => {
    const { along, at, from, to, up } = wall;
    const middle = (from + to) / 2 + 0.7;
    const spot = (off: number): [number, number] => (along === 'x' ? [middle, at + off] : [at + off, middle]);
    const [eyeX, eyeZ] = spot(side * EITHER_SIDE);
    const him = spot(-side * EITHER_SIDE);
    const floor = up ? UPPER.top : 0;
    const eye: View['from'] = [eyeX, floor + OVER_SHOULDER, eyeZ];
    const view: View = { from: eye, to: [him[0], floor + 1.3, him[1]], fov: 62, up, him };
    return { name: `through ${plan.nameOf(wall)} from ${side < 0 ? 'before' : 'behind'}`, view };
  }));
}
