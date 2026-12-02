// `lab decor`'s lecterns of the house of records (Kenneth's notes from play: the curios lectern moved into the place of
// the room's own save-slot pedestal, "we already got one near hall of heroes"; the books the library's open book; "can't
// see the pages for some reason, only half"). Read: the curios lectern stands where the pedestal stood and the pedestal
// is gone (one circle of the room's obstacles there, no save-slot object in the house), clear of every trophy and of
// the great ledger and its reader; the save slots stay reachable at the Chronicle's lectern on the hall's porch (the
// hero stood at it, its prompt "Save slots"); and each lectern's book, read from where its reader stands, shows both
// of its pages whole and printed: rays from his eye to a grid over each page's print meet the print first, and its
// canvas has ink on it. `--canary` lays a slab over half of one page, plants a second obstacle at the old pedestal's
// spot and stands the hero far from the porch's lectern: each must be seen.
import { Box3, LitMaterial, Mesh, Node, Raycaster, Vec3, boundsOf, shapes } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { ARRANGE_AT } from '../../../src/data/decor';
import { HOUSES } from '../../../src/data/houses';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { goOut, standAt, type Findings } from './decorStand';

/** the eye's height over the floor (m) of the hero reading a lectern, and how many of a page's sample points may stand
 *  hidden */
const EYE = 1.6;
const HIDDEN_MOST = 0;
/** the least a page's canvas is inked: the share of its pixels darker than `INK_LUMA` of 255 */
const INK_LEAST = 0.01;
const INK_LUMA = 130;
/** the least the curios lectern stands from a trophy's place, from the great ledger's lectern, and its reader from the
 *  ledger's reader (m) */
const CLEAR = { trophy: 1.0, ledger: 1.2, reader: 0.9 };
/** how near the old pedestal's spot an obstacle counts as one standing there (m) */
const AT_SPOT = 0.5;
/** where the hero stands from the porch's lectern to be far from it (m) */
const FAR_FROM_PORCH = 8;
/** the sample grid over a print: every this many columns of its geometry, at these fractions of its depth */
const COLUMN_STEP = 4;
/** the first column sampled (the spine's line and the outer edge are left: a ribbon lies in the gutter, and a ray at an
 *  edge passes it) and how near a point a ray's first hit counts as meeting it (m) */
const FIRST_COLUMN = 2;
const SEEN_WITHIN = 0.003;
const ALONG = [0.1, 0.5, 0.9];

/** The two lecterns whose books are read: the room's frame positions of the book and of where its reader stands. */
const READ: Record<string, { book: [number, number]; reader: [number, number] }> = {
  'curios lectern': { book: ARRANGE_AT.at, reader: ARRANGE_AT.stand },
  'great ledger': { book: [0, -0.9], reader: [0, 0.4] },
};

/** Whether `object` and all over it are shown. */
function shownAll(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Whether `object` is `group` or within it. */
function within(object: Node, group: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (o === group) return true;
  return false;
}

/** The printed pages of the open book near (x, z) of the room: each open book half's print mesh. */
function printsNear(x: number, z: number): Mesh[] {
  const prints: Mesh[] = [];
  const room = G.arena.rooms!.records.group;
  room.updateMatrixWorld(true);
  room.traverse((part) => {
    if (part.name !== 'open book half') return;
    const at = part.getWorldPosition(new Vec3());
    if (Math.hypot(at.x - x, at.z - z) > 0.6) return;
    prints.push(part.children[0] as Mesh);
  });
  return prints;
}

/** A print's sample points in the world: every `COLUMN_STEP`th column of its two edges, and the fractions between. */
function samplesOf(print: Mesh): Vec3[] {
  print.updateMatrixWorld(true);
  const position = print.geometry.attributes.position;
  const points: Vec3[] = [];
  for (let column = FIRST_COLUMN; column * 2 + 1 < position.count - 2; column += COLUMN_STEP) {
    const a = new Vec3(position.getX(column * 2), position.getY(column * 2), position.getZ(column * 2));
    const b = new Vec3(position.getX(column * 2 + 1), position.getY(column * 2 + 1), position.getZ(column * 2 + 1));
    for (const t of ALONG) points.push(a.clone().lerp(b, t).applyMatrix4(print.matrixWorld));
  }
  return points;
}

/** The sample points of `print` first met, from `eye`, by something other than the print: each named by what is met. */
function hiddenPoints(print: Mesh, eye: Vec3): string[] {
  const room = G.arena.shownGroup();
  room.updateMatrixWorld(true);
  const named: string[] = [];
  samplesOf(print).forEach((point, i) => {
    const way = point.clone().sub(eye);
    const ray = new Raycaster(eye, way.clone().normalize(), 0, way.length() + 0.01);
    const hit = ray.intersectObject(room, true).find((h) => shownAll(h.object));
    // (met at the point's own place, within a few mm, counts: the print lies 0.6 mm over its block's top)
    if (hit && (within(hit.object, print) || hit.point.distanceTo(point) < SEEN_WITHIN)) return;
    named.push(`#${i} (column ${FIRST_COLUMN + Math.floor(i / ALONG.length) * COLUMN_STEP}, ${ALONG[i % ALONG.length]}): ${hit ? hit.object.name || hit.object.type : 'nothing'}`);
  });
  return named;
}

/** The share of `print`'s canvas drawn dark (ink), or null where its map isn't a canvas. */
function inkOf(print: Mesh): number | null {
  const image = ((print.material as { map?: { image?: unknown } }).map?.image) as HTMLCanvasElement | undefined;
  if (!(image instanceof HTMLCanvasElement)) return null;
  const { data } = image.getContext('2d')!.getImageData(0, 0, image.width, image.height);
  let dark = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 0 && (data[i] + data[i + 1] + data[i + 2]) / 3 < INK_LUMA) dark++;
  }
  return dark / (data.length / 4);
}

/** Each lectern's book read from where its reader stands: both pages whole and printed. `canary` hides a page's half. */
function booksRead(f: Findings, canary: boolean): void {
  let planted: (() => void) | null = null;
  for (const [name, { book, reader }] of Object.entries(READ)) {
    const prints = printsNear(book[0], book[1]);
    if (prints.length !== 2) {
      f.problems.push(`the ${name}'s book has ${prints.length} printed pages, not 2`);
      continue;
    }
    const eye = new Vec3(reader[0], EYE, reader[1]);
    if (canary && name === 'curios lectern') planted = coverHalf(prints[1]);
    prints.forEach((print, i) => {
      const hiddenList = hiddenPoints(print, eye);
      const hidden = hiddenList.length;
      const ink = inkOf(print);
      f.lines.push(`the ${name}'s ${i ? 'right' : 'left'} page from its reader: ${samplesOf(print).length - hidden} of `
        + `${samplesOf(print).length} points seen, ${ink === null ? 'canvas not read' : `${(ink * 100).toFixed(1)}% inked`}`);
      if (hidden > HIDDEN_MOST) {
        f.problems.push(`the ${name}'s ${i ? 'right' : 'left'} page is hidden at ${hidden} points: ${hiddenList.join('; ')}`);
      }
      if (ink !== null && ink < INK_LEAST) f.problems.push(`the ${name}'s ${i ? 'right' : 'left'} page is blank`);
    });
    planted?.();
    planted = null;
  }
}

/** A slab of the canary's over the inner 60% of `print`'s width, put 3 cm over it; returns what takes it away. */
function coverHalf(print: Mesh): () => void {
  const box = boundsOf(print, new Box3(), true);
  const size = box.getSize(new Vec3());
  const middle = box.getCenter(new Vec3());
  const slab = new Mesh(shapes.box(size.x * 0.6, 0.02, size.z), new LitMaterial({ color: 0x808080 }));
  slab.position.set(middle.x, box.max.y + 0.03, middle.z);
  G.arena.rooms!.records.group.add(slab);
  return () => slab.removeFromParent();
}

/** The curios lectern where the save-slot pedestal stood, and nothing of the pedestal left: its spot, its distance from
 *  every trophy, from the ledger and its reader, and the one circle of the room's obstacles there. `canary` adds a second. */
function placed(f: Findings, canary: boolean): void {
  const [hx, hz] = HOUSES.records.half;
  const spot: [number, number] = [-hx + 0.9, hz - 1.6];
  const o = villageObject('recordsCurios');
  if (!o) {
    f.problems.push('the house of records has no curios lectern object');
    return;
  }
  if (Math.hypot(o.at[0] - spot[0], o.at[1] - spot[1]) > 0.01) {
    f.problems.push(`the curios lectern is at ${o.at.join(', ')}, not where the save-slot pedestal stood (${spot.join(', ')})`);
  }
  if (villageObject('roomChronicle')) f.problems.push('the house of records still has a save-slot pedestal object');
  const room = G.arena.rooms!.records;
  const planted = canary ? { x: spot[0], z: spot[1], r: 0.32, h: 1.2 } : null;
  if (planted) room.obstacles.push(planted);
  const there = room.obstacles.filter((ob) => Math.hypot(ob.x - spot[0], ob.z - spot[1]) < AT_SPOT && ob.h < 2);
  if (planted) room.obstacles.splice(room.obstacles.indexOf(planted), 1);
  const trophies = (room.trophyPlaces?.() ?? []).map((t) => t.at);
  const nearest = Math.min(...trophies.map((t) => Math.hypot(t.x - spot[0], t.z - spot[1])));
  const ledger = Math.hypot(READ['great ledger'].book[0] - spot[0], READ['great ledger'].book[1] - spot[1]);
  const readers = Math.hypot(READ['great ledger'].reader[0] - o.stand[0], READ['great ledger'].reader[1] - o.stand[1]);
  f.lines.push(`the curios lectern at (${o.at.join(', ')}), the old pedestal's spot: ${there.length} obstacle circle there, `
    + `${nearest.toFixed(2)} m from a trophy, ${ledger.toFixed(2)} m from the ledger, its reader ${readers.toFixed(2)} m from the ledger's`);
  if (there.length !== 1) f.problems.push(`${there.length} obstacle circles stand at the old pedestal's spot, not one`);
  if (nearest < CLEAR.trophy) f.problems.push(`the curios lectern stands ${nearest.toFixed(2)} m from a trophy`);
  if (ledger < CLEAR.ledger) f.problems.push(`the curios lectern stands ${ledger.toFixed(2)} m from the great ledger`);
  if (readers < CLEAR.reader) f.problems.push(`its reader stands ${readers.toFixed(2)} m from the ledger's reader`);
}

/** The house of records' lecterns read: where the curios lectern stands and what's left of the pedestal, and each book. */
export function lectersRead(f: Findings, canary: boolean): void {
  placed(f, canary);
  booksRead(f, canary);
}

/** The save slots reached at the Chronicle's lectern on the hall's porch (the village's own, the room's gone): the hero
 *  stood at its stand, its prompt says "Save slots" and it's the object near. `canary` stands him far from it. */
export async function saveSlotsReachable(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  await goOut(lab);
  const o = villageObject('chronicle');
  if (!o || o.use !== 'chronicle') {
    f.problems.push('the village has no chronicle object opening the save slots');
    return;
  }
  const from: [number, number] = canary ? [o.stand[0] + FAR_FROM_PORCH, o.stand[1]] : o.stand;
  await standAt(lab, from[0], from[1], Math.atan2(o.at[0] - from[0], o.at[1] - from[1]), 'third');
  const near = objectNear();
  const says = near ? labelSays(near).says : '';
  f.lines.push(`the save slots at the porch's lectern: object near ${near?.id ?? 'none'}, prompt "${says}"`);
  if (near !== o || !says.includes('Save slots')) {
    f.problems.push(`the save slots are not reachable at the porch's lectern (near: ${near?.id ?? 'none'}, "${says}")`);
  }
}

/** Whether every planted fault of the lecterns was caught. */
export function lecternCanaries(f: Findings): Record<string, boolean> {
  return {
    'half a page hidden': f.problems.some((p) => p.includes('page is hidden')),
    'a second pedestal at the old spot': f.problems.some((p) => p.includes('obstacle circles stand')),
    'the porch lectern out of reach': f.problems.some((p) => p.includes('not reachable')),
  };
}
