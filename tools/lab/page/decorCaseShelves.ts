// `lab decor`'s spots among the bookcases' books in the house of records (from play, Kenneth's round 15: "allow more
// placing on these book shelves as well"): every curio stood on one fits its shelf (on it, under the shelf above,
// within the case's sides and depth); each spot's books stand while it's bare and leave for a piece, and none of the
// books left reaches into a piece; the two bookcases pictured from where a player walks up, dressed and bare.
// `--canary` leaves a spot's books standing under its piece and stands a piece twice its size.
import { Box3, Mat4, Node, Vec3, boundsOf, type InstancedMesh } from './sceneApi.ts';
import type { Lab } from './lab';
import {
  CASE_CLEAR, DECOR, DECOR_IDS, DISPLAY_SPOTS, HOME_CASES, SPOT_IDS, type DecorId, type SpotId,
} from '../../../src/data/decor';
import { homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { shelfBooks } from '../../../src/world/homeFurniture';
import { shot } from './decorShots';
import { SETTLE, type Findings } from './decorStand';
import { builtRoom } from './roomFrame';

/** the west wall's face (the room's x) */
const WALL_X = -4.6;
/** how far a piece may stand off its shelf's top, and how close under the shelf above it may reach (m) */
const ON_SHELF = 0.002;
const HEAD_ROOM = 0.005;
/** the case's sides and back: how much of its width and depth is inside them (m, each side; the back 2 cm thick) */
const SIDE = 0.06;
const BACK = 0.022;
/** the spot every curio is tried on, alone */
const TRIED_ON: SpotId = 'case-door-3';
/** a piece's size under the canary */
const CANARY_SCALE = 2;

/** The spots among the bookcases' books, in the menu's order. */
export const caseSpots = (): SpotId[] => SPOT_IDS.filter((id) => DISPLAY_SPOTS[id].on === 'caseShelf');

/** The bookcase spot `spot` is on (`HOME_CASES`), by where it stands along the wall. */
function caseOf(spot: SpotId): (typeof HOME_CASES.cases)[number] {
  const along = -DISPLAY_SPOTS[spot].at[2];
  return HOME_CASES.cases.find((c) => Math.abs(along - c.along) < c.wide / 2)!;
}

/** Whether `object` and every group it's in is shown. */
function shownAll(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Every book shown in the house of records: each instance's box in the world (the covers' instanced meshes). */
function booksShown(): Box3[] {
  const room = builtRoom('home').group;
  room.updateMatrixWorld(true);
  const boxes: Box3[] = [];
  const matrix = new Mat4();
  room.traverse((part) => {
    const mesh = part as InstancedMesh;
    if (!mesh.isInstancedMesh || !mesh.name.startsWith('library books') || !shownAll(mesh)) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix).premultiply(mesh.matrixWorld);
      boxes.push(mesh.geometry.boundingBox!.clone().applyMatrix4(matrix));
    }
  });
  return boxes;
}

/** How piece `id` on `spot` sits on its shelf: off its top, its head room under the shelf above, and whether it keeps
 *  within the case's sides and depth (m; negative head room: into the shelf above). */
function fitOf(id: DecorId, spot: SpotId): { box: Box3; off: number; head: number; inside: boolean } {
  const p = homeDecor().find((piece) => piece.id === id)!;
  p.piece.updateMatrixWorld(true);
  const box = boundsOf(p.piece, new Box3(), true);
  const at = DISPLAY_SPOTS[spot].at;
  const kase = caseOf(spot);
  const [near, far] = [-(kase.along + kase.wide / 2 - SIDE), -(kase.along - kase.wide / 2 + SIDE)];
  const inside = box.min.z >= near && box.max.z <= far && box.min.x >= WALL_X + BACK
    && box.max.x <= WALL_X + HOME_CASES.deep;
  return { box, off: box.min.y - at[1], head: at[1] + CASE_CLEAR - box.max.y, inside };
}

/** Every curio stood alone on `TRIED_ON`: each must sit on its shelf, under the next and inside the case. */
async function everyCurioTried(lab: Lab, f: Findings): Promise<void> {
  const misfits: string[] = [];
  let least = Infinity;
  for (const id of DECOR_IDS) {
    showHomeDecor(new Map([[TRIED_ON, id]]));
    const fit = fitOf(id, TRIED_ON);
    least = Math.min(least, fit.head);
    if (Math.abs(fit.off) > ON_SHELF || fit.head < HEAD_ROOM || !fit.inside) {
      misfits.push(
        `${id} (${(fit.off * 1000).toFixed(1)} mm off, ${(fit.head * 100).toFixed(1)} cm under the shelf over it` +
          `${fit.inside ? '' : ', out of the case'})`
      );
    }
  }
  await lab.step(1);
  f.lines.push(
    `every curio on ${TRIED_ON}: ${DECOR_IDS.length - misfits.length} of ${DECOR_IDS.length} fit, the ` +
      `tallest ${(least * 100).toFixed(1)} cm under the shelf over it` +
      `${misfits.length ? `; not: ${misfits.join(', ')}` : ''}`
  );
  for (const misfit of misfits) f.problems.push(`a curio doesn't fit a bookcase's shelf: ${misfit}`);
}

/** The curios stood on the bookcases' spots for the pictures and the books' reading: the cheapest first, one a spot
 *  (small, plain pieces, as Auto-place puts there). */
function dressing(): Map<SpotId, DecorId> {
  const plain = DECOR_IDS.filter((id) => !DECOR[id].grand).sort((a, b) => DECOR[a].price - DECOR[b].price);
  return new Map(caseSpots().map((spot, i) => [spot, plain[i]]));
}

/** The spots' books read with `dressed` shown: standing on every bare spot, gone from each with a piece, and none
 *  left reaching into a piece; each piece on its shelf and inside it. `canary` leaves the first spot's books standing
 *  and stands its piece twice its size. */
function booksRead(f: Findings, dressed: ReadonlyMap<SpotId, DecorId>, canary: boolean): void {
  showHomeDecor(dressed);
  const first = [...dressed][0];
  const big = first && homeDecor().find((p) => p.id === first[1])!.piece;
  if (canary && big) {
    shelfBooks(first[0])!.visible = true;
    big.scale.multiplyScalar(CANARY_SCALE);
  }
  const books = booksShown();
  let bare = 0;
  for (const spot of caseSpots()) {
    const standing = shelfBooks(spot);
    if (!standing) {
      f.problems.push(`no books make way on ${spot}`);
      continue;
    }
    const id = dressed.get(spot);
    if (!id) {
      bare++;
      if (!standing.visible) f.problems.push(`the bare ${spot} has no books on it`);
      continue;
    }
    if (standing.visible) f.problems.push(`books still stand on ${spot} under the ${id}`);
    const fit = fitOf(id, spot);
    const into = books.filter((book) => book.intersectsBox(fit.box)).length;
    f.lines.push(`the ${id} on ${spot} (${DISPLAY_SPOTS[spot].name}): ${(fit.off * 1000).toFixed(1)} mm off its shelf, `
      + `${(fit.head * 100).toFixed(1)} cm under the next, ${fit.inside ? 'inside the case' : 'out of the case'}, `
      + `${into} books into it`);
    if (into) f.problems.push(`${into} books reach into the ${id} on ${spot}`);
    if (fit.head < HEAD_ROOM) f.problems.push(`the ${id} on ${spot} reaches into the shelf over it`);
    if (!fit.inside) f.problems.push(`the ${id} on ${spot} stands out of its bookcase`);
    if (Math.abs(fit.off) > ON_SHELF) f.problems.push(`the ${id} on ${spot} stands off its shelf`);
  }
  if (canary && big) big.scale.divideScalar(CANARY_SCALE);
  f.lines.push(`the bookcases' shelves: ${dressed.size} spots with a piece, ${bare} bare with their books`);
}

/** where each bookcase's shelves are looked at from (the room's frame: its middle at the eye, and the way back) */
const CASES_SEEN: Record<string, { at: Vec3; from: Vec3 }> = {
  'door bookcase shelves': { at: new Vec3(-4.41, 1.15, 1.9), from: new Vec3(1, 0.25, -0.55) },
  'trophy bookcase shelves': { at: new Vec3(-4.41, 1.15, -1.7), from: new Vec3(1, 0.25, 0.1) },
};

/** The two bookcases from where a player walks up to them and nearer, `state` naming what's on them. */
function casesPictured(lab: Lab, f: Findings, state: string): void {
  for (const [name, { at, from }] of Object.entries(CASES_SEEN)) {
    f.moments.push(shot(lab, `decor-records-${name.replace(/ /g, '-')}-${state}`, [`the ${name}, ${state}`], {
      'walking up': { at, from, distance: 3.0, fov: 50 },
      'near': { at, from, distance: 1.6, fov: 50 },
    }));
  }
}

/** The bookcases' spots read and pictured, dressed and bare; left bare. */
export async function caseShelvesRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await everyCurioTried(lab, f);
  const dressed = dressing();
  booksRead(f, dressed, canary);
  await lab.step(SETTLE);
  casesPictured(lab, f, 'dressed');
  booksRead(f, new Map(), false);
  await lab.step(SETTLE * 3);
  casesPictured(lab, f, 'bare');
}

/** Whether each planted fault was caught. */
export function caseShelvesCanaries(f: Findings): Record<string, boolean> {
  return {
    "a spot's books left under its piece": f.problems.some(p => p.includes('books still stand on case-')),
    "a piece on a bookcase's shelf twice its size": f.problems.some(p =>
      p.includes('reaches into the shelf over it')
    ),
  };
}

