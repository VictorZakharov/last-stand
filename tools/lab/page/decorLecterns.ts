// `lab decor`'s curios lectern, in the player's house (from Victor's review of #1076: the curios placed in the
// player's own house, the House of Records without them; before, Kenneth's from play: "can't see the pages for some
// reason, only half"). Read: the curios lectern is the house's own object (none in the House of Records, whose
// save-slot pedestal stands again as before the curios), one circle of the room's obstacles at it, clear of the
// stash's chest and its user; the save slots stay reachable at the Chronicle's lectern on the hall's porch (the hero
// stood at it, its prompt "Save slots"); and the lectern's book, read from where its reader stands, shows both of its
// pages whole and printed: rays from his eye to a grid over each page's print meet the print first, and its canvas has
// ink on it. `--canary` lays a slab over half of one page, plants a second obstacle at the lectern and stands the hero
// far from the porch's lectern: each must be seen.
import { Box3, LitMaterial, Mesh, Node, Raycaster, Vec3, boundsOf, shapes } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { ARRANGE_AT } from '../../../src/data/decor';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { HOME_CHEST } from '../../../src/data/houses/home';
import { labelSays, objectNear, villageObject } from '../../../src/game/village';
import { goOut, standAt, type Findings } from './decorStand';
import { builtRoom } from './roomFrame';

/** the eye's height over the floor (m) of the hero reading a lectern, and how many of a page's sample points may stand
 *  hidden */
const EYE = 1.6;
const HIDDEN_MOST = 0;
/** the least a page's canvas is inked: the share of its pixels darker than `INK_LUMA` of 255 */
const INK_LEAST = 0.01;
const INK_LUMA = 130;
/** the least the curios lectern stands from the stash's chest, and its reader from the chest's user (m) */
const CLEAR = { chest: 1.2, reader: 0.9 };
/** how near the lectern an obstacle counts as one standing there (m) */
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

/** The lectern whose book is read (in the player's house): the room's frame positions of the book and of where its
 *  reader stands. */
const READ: Record<string, { book: [number, number]; reader: [number, number] }> = {
  'curios lectern': { book: ARRANGE_AT.at, reader: ARRANGE_AT.stand },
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
  const room = builtRoom('home').group;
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
    named.push(
      `#${i} (column ${FIRST_COLUMN + Math.floor(i / ALONG.length) * COLUMN_STEP}, ${ALONG[i % ALONG.length]}): ` +
      `${hit ? hit.object.name || hit.object.type : 'nothing'}`
    );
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

/** Each lectern's book read from where its reader stands: both pages whole
 * and printed. `canary` hides a page's half. */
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
      f.lines.push(
        `the ${name}'s ${i ? 'right' : 'left'} page from its reader: ${samplesOf(print).length - hidden} of ` +
          `${samplesOf(print).length} points seen, ` +
          `${ink === null ? 'canvas not read' : `${(ink * 100).toFixed(1)}% inked`}`
      );
      if (hidden > HIDDEN_MOST) {
        f.problems.push(
          `the ${name}'s ${i ? 'right' : 'left'} page is hidden at ${hidden} points: ${hiddenList.join('; ')}`
        );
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
  builtRoom('home').group.add(slab);
  return () => slab.removeFromParent();
}

/** The House of Records' own room as built: its group (`room records`) inside the house's scene, where the living
 *  room is joined to it (`joinHouses`, world/houseScene.ts); the room's group where it stands alone. */
function recordsHalf(): Node {
  const group = builtRoom('records').group;
  const halves = (group.userData.rooms as Node[] | undefined) ?? [group];
  const own = halves.find((half) => half.name === 'room records');
  if (!own) throw new Error('lab: the House of Records has no group of its own in its scene');
  return own;
}

/** The curios lectern the player's house's own, none in the House of Records (its save-slot pedestal back), one circle
 *  of the room's obstacles at it, clear of the stash's chest and its user. `canary` adds a second circle. */
function placed(f: Findings, canary: boolean): void {
  const o = villageObject('homeCurios');
  if (!o) {
    f.problems.push('the player\'s house has no curios lectern object');
    return;
  }
  const curiosIn = HOUSE_OBJECTS.filter((other) => other.use === 'curios').map((other) => other.room);
  const pedestal = villageObject('roomChronicle')?.room;
  f.lines.push(
    `curios lecterns in: ${curiosIn.join(', ') || 'no house'}; the save-slot pedestal in: ${pedestal ?? 'none'}`
  );
  if (curiosIn.length !== 1 || curiosIn[0] !== 'home')
    f.problems.push(`the curios lecterns stand in ${curiosIn.join(', ')}`);
  if (pedestal !== 'records') f.problems.push('the House of Records has lost its save-slot pedestal');
  // (the House of Records as before the curios: not one piece built in it. Its own half alone: joined with the
  // living room into one scene, the room's group is the house's, and the living room's 40 pieces were counted)
  let inRecords = 0;
  recordsHalf().traverse((part) => {
    if (part.userData.curio) inRecords++;
  });
  f.lines.push(`curio pieces built in the House of Records: ${inRecords}`);
  if (inRecords) f.problems.push(`the House of Records holds ${inRecords} curio pieces`);
  const room = builtRoom('home');
  const spot = o.at;
  const planted = canary ? { x: spot[0], z: spot[1], r: 0.32, h: 1.2 } : null;
  if (planted) room.obstacles.push(planted);
  const there = room.obstacles.filter((ob) => Math.hypot(ob.x - spot[0], ob.z - spot[1]) < AT_SPOT && ob.h < 2);
  if (planted) room.obstacles.splice(room.obstacles.indexOf(planted), 1);
  const chest = Math.hypot(HOME_CHEST.x - spot[0], HOME_CHEST.z - spot[1]);
  const readers = Math.hypot(HOME_CHEST.stand[0] - o.stand[0], HOME_CHEST.stand[1] - o.stand[1]);
  f.lines.push(
    `the curios lectern at (${spot.join(', ')}): ${there.length} obstacle circle there, ${chest.toFixed(2)} m ` +
      `from the stash's chest, its reader ${readers.toFixed(2)} m from the chest's user`
  );
  if (there.length !== 1) f.problems.push(`${there.length} obstacle circles stand at the curios lectern, not one`);
  if (chest < CLEAR.chest) f.problems.push(`the curios lectern stands ${chest.toFixed(2)} m from the stash's chest`);
  if (readers < CLEAR.reader) f.problems.push(`its reader stands ${readers.toFixed(2)} m from the chest's user`);
}

/** The curios lectern read: where it stands, and its book. */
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
    'a second circle at the lectern': f.problems.some((p) => p.includes('obstacle circles stand')),
    'the porch lectern out of reach': f.problems.some((p) => p.includes('not reachable')),
  };
}
