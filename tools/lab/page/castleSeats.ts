// `lab castleseats`: the hero sat on every seat of Highwarden's four places that he's offered, asked from two spots
// off it.
// From play: "here I press sit, he approaches but does not sit" (the gallery's settle, the chapel's front pew: his last
// steps were steered round the hall's furniture, a floor below), and "why lying down on bed leaves a wand hanging in
// mid air". Each seat asked for must have him sat within a few seconds. Lain down, what he carries must stand on the
// floor and lean on the bed as it's drawn, or not be drawn at all. `canary` has the other floor's furniture in his way
// again, and what he leans lifted off the floor: both must be found.
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import { stands, walkLength } from '../../../src/world/walkPath';
import { floorFree, seatSpotAt, SIT_REACH, type Seat } from '../../../src/world/seats';
import { setAloft, standsAloft } from '../../../src/world/ground';
import { stageCamera } from '../../../src/core/renderer';
import { Box3, Mesh, Raycaster, Vec3, boundsOf, type Node } from './sceneApi.ts';
import type { Fixture, Lab, Pictured, Report } from './lab';
import { toLobby } from './hallMoves';
import { goInto, outOfRooms, placeAt } from './roomsEntered';
import { unposed } from './unposed';

/** What `lab castleseats` takes: the seats whose name has `only` in it, the beds pictured with `pictures`. */
export interface CastleSeatsOptions {
  canary: boolean;
  only: string | null;
  pictures: boolean;
  shard: string | null;
  fixture: Fixture;
}

const FPS = 60;
/** the longest he may take from the asking till he's sat (s), and till he lies (s) */
const SAT_WITHIN = 11;
const LIES_AFTER = 3;
/** how far off a seat's piece he's stood to be asked, first the nearest (m), and how many of those spots are tried,
 * this far
 *  apart at the least (m) */
const ASKED_FROM = [0.5, 0.9, 1.4, 1.9];
const SPOTS = 2;
const APART = 1;
/** how many ways round a seat a spot is looked for, from the way it faces on */
const WAYS = 16;
/** a way there longer than this is through another room (m) */
const WAY_MOST = 7;
/** how far round a seat nobody can be asked from its floor is mapped, and how finely (m) */
const MAPPED = { out: 2, cell: 0.2 };
/** his way told where he never sat: a place every so many frames, and how many of the last */
const TRAIL = { every: 12, said: 14 };
/** how far over the floor what he leans may stand, and how far off the bed it may be where it's nearest (m) */
const STANDS_WITHIN = 0.03;
const LEANS_WITHIN = 0.06;
/** how deep in the bed what stands beside it may go (m): stood on the floor in the middle of the mattress, it looked
 *  hung in the air */
const SUNK_MOST = 0.03;
/** how far outside a point of what stands by a bed the bed's side is looked for from (m), and how many of its points
 *  are read */
const OUTSIDE = 0.4;
const POINTS = 160;
const ray = new Raycaster();
/** what the canary lifts it by, and pushes it into the bed by (m) */
const LIFTED = 0.2;
const SUNK = 0.15;

const PLACES: readonly RoomId[] = ['castle', 'castleKeep', 'castleHigh', 'castleCellars'];

/** A seat of a place, as a fault names it. */
interface Offered { seat: Seat; place: RoomId; name: string }

/** What `seat` is: its piece's name where it's drawn under one, and where it stands. */
function nameOf(seat: Seat, place: RoomId): string {
  const kind = seat.bed ? 'bed' : seat.entry ? 'chair' : seat.stool ? 'stool' : 'bench';
  let named = '';
  for (let node: Node | null = seat.outline[0]?.root ?? null; node && !named; node = node.parent) named = node.name;
  const [x, z] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
  return `${place} ${named || kind} (${kind}) at ${x.toFixed(1)}, ${(seat.floor ?? 0).toFixed(1)}, ${z.toFixed(1)}`;
}

/** A spot he's asked from, and where on the seat's piece the cursor points as he is (`Pointed`, world/seats.ts). */
interface Asked { at: [number, number]; on: [number, number] }

/** Why the ways looked at round the last seat gave no spot to ask him from, counted. */
const refused = { far: 0, shut: 0, noSpot: 0, longWay: 0 };

/** Where he's asked from: open floor off `seat`'s piece, on its floor, a short walk from it, as near as a seat is
 *  offered. */
function askedFrom(seat: Seat): Asked[] {
  // (what's free is asked of the floor he stands on)
  setAloft((seat.floor ?? 0) > 0);
  const { radius } = G.player;
  const box = boxOf(seat.outline[0].root);
  const { x, z } = box.getCenter(new Vec3());
  const faces = seat.faces ? Math.atan2(seat.faces.x, seat.faces.z) : 0;
  const found: Asked[] = [];
  Object.assign(refused, { far: 0, shut: 0, noSpot: 0, longWay: 0 });
  const refuse = (why: keyof typeof refused): void => { refused[why]++; };
  for (const out of ASKED_FROM) {
    for (let k = 0; k < WAYS && found.length < SPOTS; k++) {
      const way = faces + (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI * 2) / WAYS;
      const [ux, uz] = [Math.sin(way), Math.cos(way)];
      // (out of the piece's box that way, then on by `out`)
      const sideX = (box.max.x - x) / Math.max(1e-6, Math.abs(ux));
      const sideZ = (box.max.z - z) / Math.max(1e-6, Math.abs(uz));
      const side = Math.min(sideX, sideZ);
      const at: [number, number] = [x + ux * (side + out), z + uz * (side + out)];
      const on: [number, number] = [x + ux * side * 0.9, z + uz * side * 0.9];
      if (found.some((one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1]) < APART)) continue;
      if (Math.hypot(at[0] - on[0], at[1] - on[1]) > SIT_REACH - 0.05) {
        refuse('far');
        continue;
      }
      if (!floorFree({ ...seat, circles: [] }, at[0], at[1], radius)) {
        refuse('shut');
        continue;
      }
      const spot = seatSpotAt(seat, on[0], on[1], new Vec3(at[0], 0, at[1]), radius);
      if (!spot) refuse('noSpot');
      else if (walkLength(at[0], at[1], spot.fx, spot.fz, radius, seat.floor ?? 0) >= WAY_MOST) refuse('longWay');
      else found.push({ at, on });
    }
  }
  return found;
}

/** The floor round `seat` as his walk's grid has it: open (.), shut (#), the seat's piece (o) and where he steps in
 *  from (S). */
function floorRound(seat: Seat): string {
  const { radius } = G.player;
  const box = boxOf(seat.outline[0].root);
  const { x, z } = box.getCenter(new Vec3());
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([ux, uz]) => seatSpotAt(seat, x + ux, z + uz, new Vec3(x + ux * 2, 0, z + uz * 2), radius));
  const rows: string[] = [];
  for (let atZ = box.min.z - MAPPED.out; atZ <= box.max.z + MAPPED.out; atZ += MAPPED.cell) {
    let row = '';
    for (let atX = box.min.x - MAPPED.out; atX <= box.max.x + MAPPED.out; atX += MAPPED.cell) {
      const isSpot = spots.some((spot) => spot && Math.hypot(spot.fx - atX, spot.fz - atZ) < MAPPED.cell * 0.7);
      const onPiece = atX > box.min.x && atX < box.max.x && atZ > box.min.z && atZ < box.max.z;
      row += isSpot ? 'S' : onPiece ? 'o' : stands(atX, atZ, radius) ? '.' : '#';
    }
    rows.push(row);
  }
  return rows.join('\n');
}

/** What stands nearest a body at `x`, `z` on the floor he's on, for a stop's line. */
function heldBy(x: number, z: number): string {
  const { radius } = G.player;
  let nearest = { room: Infinity, line: 'nothing' };
  for (const obstacle of G.arena.obstacles) {
    if (obstacle.aloft !== undefined && obstacle.aloft !== standsAloft()) continue;
    const room = Math.hypot(obstacle.x - x, obstacle.z - z) - obstacle.r - radius;
    if (room >= nearest.room) continue;
    const where = `${obstacle.x.toFixed(2)}, ${obstacle.z.toFixed(2)}, ${obstacle.r.toFixed(2)} m round`;
    nearest = { room, line: `${obstacle.moves ? 'somebody' : 'a thing'} at ${where}, ${(room
      * 100).toFixed(0)} cm off` };
  }
  return nearest.line;
}

/** Asked to sit on `seat` from `at`: how long till he was sat (s), or why he wasn't. */
async function satFrom(lab: Lab, seat: Seat, { at, on }: Asked): Promise<number | string> {
  const { sitting } = G.player;
  sitting.clear();
  setAloft((seat.floor ?? 0) > 0);
  placeAt(at, Math.atan2(seat.ax - at[0], seat.az - at[1]));
  await lab.step(4);
  if (!sitting.useAt(G.player, seat, on[0], on[1])) return 'he was refused it';
  const trail: string[] = [];
  for (let frame = 0; frame < SAT_WITHIN * FPS; frame++) {
    await lab.step(1);
    if (sitting.sat) return frame / FPS;
    if (frame % TRAIL.every === 0) trail.push(`${G.player.pos.x.toFixed(2)},${G.player.pos.z.toFixed(2)}`);
    if (frame > 20 && !sitting.under) break;
  }
  const spot = seatSpotAt(seat, on[0], on[1], new Vec3(at[0], 0, at[1]), G.player.radius);
  const { x, z } = G.player.pos;
  const short = spot ? Math.hypot(spot.fx - x, spot.fz - z).toFixed(2) : '?';
  return `he walked and never sat, ${short} m short of where he'd stand for it, at ${x.toFixed(2)}, ${z.toFixed(2)}`
    + `, against ${heldBy(x, z)}; he'd stand at ${spot?.fx.toFixed(2)}, ${spot?.fz.toFixed(2)}`
    + `; his last steps ${trail.slice(-TRAIL.said).join(' ')}`;
}

/** The world box of what's shown of `node`: what hides the whole of it, its floor left out as he stands under it, isn't
 *  asked. */
function boxOf(node: Node): Box3 {
  const box = new Box3();
  node.traverseVisible((part) => {
    if (part instanceof Mesh) box.union(boundsOf(part, new Box3(), true));
  });
  return box;
}

/** What he has let go of, as it's drawn now. */
function putDown(): Node[] {
  const found: Node[] = [];
  G.player.obj.traverse((node) => {
    if (node.userData.hung && isDrawn(node)) found.push(node);
  });
  return found;
}

function isDrawn(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** How far what stands at `points` is from `seat`'s own piece as drawn, at the nearest (m). */
function offThePiece(seat: Seat, box: Box3): number {
  const { x, z } = box.getCenter(new Vec3());
  const [middleX, middleZ] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
  const own = boxOf(seat.outline[0].root);
  const dx = Math.max(own.min.x - box.max.x, box.min.x - own.max.x, 0);
  const dz = Math.max(own.min.z - box.max.z, box.min.z - own.max.z, 0);
  const inside = Math.hypot(x - middleX, z - middleZ) < 0.2 ? Infinity : 0;
  return Math.max(Math.hypot(dx, dz), inside);
}

/** The way across `seat`, a bed, from the side `spot` is on: the way he sits down on it. */
function inwardFrom(seat: Seat, spot: Vec3): Vec3 {
  const inward = new Vec3(seat.faces!.x, 0, seat.faces!.z);
  return inward.x * (seat.ax - spot.x) + inward.z * (seat.az - spot.z) < 0 ? inward.negate() : inward;
}

/** How deep past the side of `seat`'s own piece as drawn `thing` goes, below the piece's top (m): read from outside
 *  on, at each height. Measured to a box round the whole piece, a great bed's carved posts put a bow stood by its side
 *  10 cm into it. */
function sunkIn(seat: Seat, thing: Node): number {
  const { root } = seat.outline[0];
  const middle = boxOf(thing).getCenter(new Vec3());
  const inward = inwardFrom(seat, middle);
  const top = (seat.floor ?? 0) + (seat.bed ?? 0);
  const at = new Vec3();
  const from = new Vec3();
  let most = 0;
  thing.traverse((node) => {
    if (!(node instanceof Mesh) || !isDrawn(node)) return;
    const { position } = node.geometry.attributes;
    for (let k = 0; k < position.count; k += Math.ceil(position.count / POINTS)) {
      at.fromBufferAttribute(position, k).applyMatrix4(node.matrixWorld);
      if (at.y > top) continue;
      from.copy(at).addScaledVector(inward, -OUTSIDE);
      ray.set(from, inward);
      ray.far = OUTSIDE;
      const [met] = ray.intersectObject(root, true);
      if (met) most = Math.max(most, OUTSIDE - met.distance);
    }
  });
  return most;
}

/** the faults the canary plants in what he leans by a bed: off the floor, or pushed into the bed's side */
type Planted = 'lifted' | 'sunk';

/** `thing` moved by `off`, in the world's axes: what holds it (his hand, his back) is turned any way. */
function moveBy(thing: Node, off: Vec3): void {
  thing.position.copy(thing.parent!.worldToLocal(thing.getWorldPosition(new Vec3()).add(off)));
}

/** Lain on `seat`: what's wrong with what he put down, a line of how it stands, and a picture of it. */
async function lainOn(lab: Lab, { seat, name }: Offered, planted: Planted | null, pictures: boolean)
  : Promise<{ line: string; faults: string[]; pictured: Pictured[] }> {
  await lab.step(LIES_AFTER * FPS);
  const floor = seat.floor ?? 0;
  const things = putDown();
  for (const thing of things) {
    if (planted === 'lifted') moveBy(thing, new Vec3(0, LIFTED, 0));
    if (planted === 'sunk') moveBy(thing, inwardFrom(seat, thing.getWorldPosition(new Vec3())).multiplyScalar(SUNK));
  }
  G.player.obj.updateMatrixWorld(true);
  const faults: string[] = [];
  const said = things.map((thing) => {
    const box = boxOf(thing);
    const [over, off] = [box.min.y - floor, offThePiece(seat, box)];
    const what = thing.name || thing.parent?.name || 'a piece';
    if (Math.abs(over) > STANDS_WITHIN) {
      faults.push(`${name}: his ${what} stands ${(over * 100).toFixed(0)} cm over the floor`);
    }
    if (off > LEANS_WITHIN) {
      faults.push(`${name}: his ${what} leans on nothing, ${(off * 100).toFixed(0)} cm off the bed`);
    }
    const sunk = sunkIn(seat, thing);
    if (sunk > SUNK_MOST) faults.push(`${name}: his ${what} goes ${(sunk * 100).toFixed(0)} cm into the bed`);
    const [foot, away, into] = [over, off, sunk].map((metres) => (metres * 100).toFixed(1));
    return `${what} foot ${foot} cm, ${away} cm off, ${into} cm in, top ${(box.max.y - floor).toFixed(2)} m`;
  });
  const pictured: Pictured[] = [];
  if (pictures) {
    const { x, z } = G.player.pos;
    const way = seat.faces!;
    const side = Math.sign((x - seat.ax) * way.x + (z - seat.az) * way.z) || 1;
    const pos = new Vec3(seat.ax + way.x * side * 2.3 + way.z * 1.1, floor + 1.9, seat.az + way.z * side * 2.3
      - way.x * 1.1);
    stageCamera({ pos, look: new Vec3(seat.ax, floor + 0.6, seat.az), fov: 50 }, true);
    await lab.step(2);
    pictured.push(await lab.screenNow(name, said));
    stageCamera(null);
  }
  return { line: `${name}: lain down, ${said.length ? said.join('; ') : 'nothing of his drawn'}`, faults, pictured };
}

/** Every seat of the castle offered him, by its name: with `only`, in the places it names (all where it names
 * none), those
 *  with any of its other words in theirs. */
async function eachPlace(lab: Lab, only: string | null, run: (offered: Offered) => Promise<void>): Promise<number> {
  const asked = only?.split(',').map((word) => word.trim()).filter(Boolean) ?? [];
  const places = PLACES.filter((place) => asked.includes(place));
  const words = asked.filter((word) => !places.some((place) => place === word));
  let seen = 0;
  for (const place of places.length ? places : PLACES) {
    await goInto(lab, place);
    for (const seat of [...G.arena.seats]) {
      const offered = { seat, place, name: nameOf(seat, place) };
      if (!seat.tap || seat.reserved) continue;
      if (words.length && !words.some((word) => offered.name.includes(word))) continue;
      seen++;
      await run(offered);
    }
    G.player.sitting.clear();
    setAloft(false);
    outOfRooms();
  }
  return seen;
}

/** The canary: the hall's furniture in his way upstairs, and what he leans by a bed off the floor or in the bed. */
async function canaries(lab: Lab): Promise<Report> {
  const lines: string[] = [];
  const caught = { shut: false, lifted: false, sunk: false };
  await eachPlace(lab, 'castleKeep', async (offered) => {
    const { seat } = offered;
    if (!(seat.floor ?? 0)) return;
    const [at] = askedFrom(seat);
    if (!at) return;
    if (!seat.bed && !caught.shut) {
      const [x, z] = [(seat.ax + seat.bx) / 2, (seat.az + seat.bz) / 2];
      const planted = [-0.5, 0, 0.5].map((off) => ({
        x: x + seat.faces!.x * 0.7 + seat.faces!.z * off, z: z + seat.faces!.z * 0.7 - seat.faces!.x * off,
          r: 0.3, h: 1,
      }));
      G.arena.obstacles.push(...planted);
      caught.shut = typeof await unposed(() => satFrom(lab, seat, at)) === 'string';
      G.arena.obstacles.splice(G.arena.obstacles.length - planted.length, planted.length);
    }
    if (!seat.bed) return;
    for (const [planted, says] of [['lifted', 'over the floor'], ['sunk', 'into the bed']] as const) {
      if (caught[planted] || typeof await satFrom(lab, seat, at) !== 'number') continue;
      caught[planted] = (await lainOn(lab, offered, planted, false)).faults.some((fault) => fault.includes(says));
    }
  });
  const problems: string[] = [];
  const faults = [
    ['a seat shut off', caught.shut],
    ['what he leaned lifted', caught.lifted],
    ['what he leaned pushed into the bed', caught.sunk],
  ] as const;
  for (const [what, found] of faults) {
    lines.push(`canary, ${what}: ${found ? 'caught' : 'NOT caught'}`);
    if (!found) problems.push(`castleseats: the canary's fault went unseen: ${what}`);
  }
  return { text: lines.join('\n'), problems, moments: [] };
}

/** `lab castleseats`: every seat of Highwarden's that he's offered, sat on. */
export async function castleSeats(lab: Lab, options: CastleSeatsOptions): Promise<Report> {
  const { canary, only, pictures, shard, fixture } = options;
  await lab.setup(fixture);
  // (the set-up starts a run, and no door of the village's opens in one)
  await toLobby(lab);
  // (the lab holds every hero it meets off his seats)
  G.player.sits = true;
  if (canary) return canaries(lab);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  let [nth, asked, sat] = [0, 0, 0];
  const [share, shares] = (shard ?? '1/1').split('/').map(Number);
  const seen = await eachPlace(lab, only, async (offered) => {
    const { seat, name } = offered;
    if (nth++ % shares !== share - 1) return;
    asked++;
    const spots = askedFrom(seat);
    if (!spots.length) {
      problems.push(`${name}: no open floor to ask him from (of the spots round it ${refused.far} too far, `
        + `${refused.shut} shut, ${refused.noSpot} with no spot on it, ${refused.longWay} with no short way)`);
      lines.push(name, floorRound(seat));
      return;
    }
    const took: string[] = [];
    for (const [k, at] of spots.entries()) {
      const lies = !!seat.bed && k === 0;
      const run = (): Promise<number | string> => satFrom(lab, seat, at);
      const got = lies ? await run() : await unposed(run);
      if (typeof got === 'string') {
        problems.push(`${name}, from ${at.at.map((one) => one.toFixed(1)).join(', ')}: ${got}`);
        continue;
      }
      took.push(`${got.toFixed(1)} s`);
      if (!lies) continue;
      const { line, faults, pictured } = await lainOn(lab, offered, null, pictures);
      lines.push(line);
      problems.push(...faults);
      moments.push(...pictured);
    }
    if (took.length === spots.length) sat++;
    lines.push(`${name}: sat after ${took.join(', ') || 'never'}`);
  });
  if (!seen) throw new Error(`lab: castleseats: no seat of the castle has "${only}" in its name`);
  lines.push(`${sat} seats of ${asked} asked sat on from every spot (${seen} in all)`);
  return { text: lines.join('\n'), problems, moments };
}
