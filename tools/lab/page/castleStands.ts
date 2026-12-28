// `lab castlestands`: whatever keeps a body off in Highwarden's four places stands on the floor as it's drawn. The
// scenery is built twice over, by workers for the game and on the page for the studio and where a worker fails, and
// the studio's pictures say nothing of the first: told the ward's heights, the worker lifted the garden's pavilion and
// its three statues onto the court a second time, and they hung in the air for a week. So each circle that stops a
// body is read in the game's own build: something is drawn within it, just over its floor, or within one of the
// circles it touches (what hangs between a rack's posts, a table's top). `canary` lifts all that's drawn of the ward as
// much, and it must be said.
import { COURT } from '../../../src/data/castlePlan';
import type { RoomId } from '../../../src/data/houses';
import { roomHere } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { gatherNear, type Near, type Reach } from '../../../src/world/drawnNear';
import { groundHeight } from '../../../src/world/ground';
import type { Lab, Report } from './lab';
import { toLobby } from './hallMoves';
import { goInto } from './roomsEntered';
import { Vec3 } from './sceneApi.ts';
import { passesThrough } from './withinRound';
import type { Mesh, Node } from './sceneApi.ts';

/** What `lab castlestands` takes. */
export interface CastleStandsOptions { canary: boolean }

const PLACES: readonly RoomId[] = ['castle', 'castleKeep', 'castleHigh', 'castleCellars'];
/** over its floor, where a thing's foot is looked for (m): clear of the floor's own flags, and under a table's top */
const FOOT = { from: 0.05, to: 0.45 };
/** how far apart two circles of one thing may lie (m): a table's top is stopped by circles its legs aren't in */
const TOUCHING = 0.15;
/** the most things at fault named in a place */
const NAMED = 12;
/** the steps a thing's lowest is looked for in, over its floor (m), and the numbers of a triangle's corners */
const STEP = 0.1;
const CORNERS = 9;

/** A circle that stops a body: where, and the floor under it. */
interface Stood { x: number; z: number; r: number; h: number; floor: number }

const metres = (value: number): string => value.toFixed(1);

/** What stops a body on the lower floor of the place he's in, but whoever walks there, whose circle goes with him. */
function stoodHere(): Stood[] {
  return G.arena.obstacles
    .filter((one) => !one.aloft && !one.moves)
    .map(({ x, z, r, h }) => ({ x, z, r, h: h ?? FOOT.to, floor: groundHeight(x, z) }));
}

/** Whether `mesh` is drawn to the eye: shown, and not a caster for the sun's shadow alone. */
function isDrawn(mesh: Mesh): boolean {
  for (let node: Node | null = mesh; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return Array.isArray(mesh.material) || mesh.material.colorWrite !== false;
}

/** What's drawn round `one`, from `from` to `to` over its floor (m). */
function drawnRound(place: Node, one: Stood, from: number, to: number): Near {
  const middle = new Vec3(one.x, one.floor + (from + to) / 2, one.z);
  const reach: Reach = { aside: one.r, under: (to - from) / 2, over: (to - from) / 2 };
  return gatherNear(place, [middle], reach)[0];
}

/** Whether anything of `near` stands in `one` between two heights over its floor (m). */
function isDrawnBetween({ corners, owners }: Near, { x, z, r, floor }: Stood, from: number, to: number): boolean {
  const round = { x, z, r, from: floor + from, to: floor + to };
  return owners.some((mesh, k) => isDrawn(mesh) && passesThrough(corners, k * CORNERS, round));
}

/** The lowest of what's drawn over `one`'s floor, or null where nothing is (m). */
function lowestOver(place: Node, one: Stood): number | null {
  const top = one.h + COURT * 2;
  const near = drawnRound(place, one, FOOT.from, top);
  for (let from = FOOT.from; from < top; from += STEP) {
    if (isDrawnBetween(near, one, from, from + STEP)) return from;
  }
  return null;
}

/** Whether somebody stands in `one` (a guard at his post: a body is posed, and its triangles aren't gathered). */
function heldBySomebody({ bodies }: Near, one: Stood): boolean {
  const hips = new Vec3();
  return bodies.some((body) => {
    body.skeleton.bones[0].getWorldPosition(hips);
    return Math.hypot(hips.x - one.x, hips.z - one.z) < one.r;
  });
}

/** Whether something stands in `one`, on its floor. */
function stands(place: Node, one: Stood): boolean {
  const near = drawnRound(place, one, FOOT.from, FOOT.to);
  return isDrawnBetween(near, one, FOOT.from, FOOT.to) || heldBySomebody(near, one);
}

/** `stood` by the things they're of: those that touch, one after another. */
function thingsOf(stood: readonly Stood[]): Stood[][] {
  const left = new Set(stood);
  const things: Stood[][] = [];
  for (const first of stood) {
    if (!left.delete(first)) continue;
    const thing = [first];
    for (const one of thing) {
      for (const other of left) {
        if (Math.hypot(other.x - one.x, other.z - one.z) > one.r + other.r + TOUCHING) continue;
        left.delete(other);
        thing.push(other);
      }
    }
    things.push(thing);
  }
  return things;
}

/** What's wrong with how the things of `place` stand, each in a line. */
function hanging(place: Node, stood: readonly Stood[]): string[] {
  return thingsOf(stood)
    .filter((thing) => !thing.some((one) => stands(place, one)))
    .map(([one]) => {
      const lowest = lowestOver(place, one);
      const over = lowest === null ? 'nothing is drawn there' : `what's drawn there starts ${metres(lowest)} m up`;
      return `at ${metres(one.x)}, ${metres(one.z)} a body is stopped (${metres(one.r)} m round), and ${over}`;
    });
}

/** All that's drawn of `place` lifted by the court's height, as the worker had the garden's stone. */
function lift(place: Node): void {
  place.matrixAutoUpdate = place.matrixWorldAutoUpdate = true;
  place.traverse((node: Node) => {
    node.matrixWorldAutoUpdate = true;
  });
  place.position.y += COURT;
  place.updateMatrixWorld(true);
}

/** `lab castlestands`: the whole measure. */
export async function castleStands(lab: Lab, { canary }: CastleStandsOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  await toLobby(lab);
  for (const id of canary ? PLACES.slice(0, 1) : PLACES) {
    await goInto(lab, id);
    if (roomHere() !== id) throw new Error(`lab: he never came into the ${id}`);
    const place = G.arena.roomOf(id).group;
    if (canary) lift(place);
    const stood = stoodHere();
    const faults = hanging(place, stood);
    lines.push(`${id}: ${stood.length} circles stop a body, ${thingsOf(stood).length} things, `
      + `${faults.length} of them off its floor`);
    problems.push(...faults.slice(0, NAMED).map((fault) => `${id}: ${fault}`));
    if (faults.length > NAMED) problems.push(`${id}: ${faults.length - NAMED} more`);
  }
  return { text: lines.join('\n'), problems };
}
