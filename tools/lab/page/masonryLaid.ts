// `lab masonry`: every wall of laid stone in the Trials' places (a mesh marked `userData.masonry`: the tunnel portal,
// the tunnel's stair up) read two ways (Kenneth's round 19, his picture 372 of the portal: "Fix blocks here"; its
// voussoirs leaned off their ring, its courses ran crooked into it and its joints read as dark wedges).
// - Its layout, as laid (`readLayout` in src/world/trials/masonry.ts): no two stones overlapping, and no hole on the
//   face it covers wider than a joint, read on a 1 cm grid.
// - Its face as drawn: a ray every `GRID` m over the face it covers, cast at its mesh from in front along the face's
//   normal. Where the layout has a stone, the ray must meet it at the stone's face (flush, or standing out by what
//   the stone is laid proud), give or take its wear; where it has a joint, no further back than the mortar. A ray met
//   well before the face is a rock heaped in front (counted apart, not a fault).
// Its canary lays the portal again with a voussoir slid 6 cm across its neighbour and a stone of the courses left
// out, which both reads must catch, and the sunken stair's door wall again with the stone at the ring's foot left out
// (round 25, Kenneth: "some spots around the arch where the portal is, on left and right, where some rocks are
// missing"). Pictures: the stair's door from the landing and from three quarters, the portal from the chamber, close
// up as Kenneth saw it, and the tunnel's stairs.
import type { Lab, Pictured, Report } from './lab';
import { intoChamber } from './intoChamber';
import { Mesh, Raycaster, Vec3, Node, type LitMaterial } from './sceneApi.ts';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import type * as Masonry from '../../../src/world/trials/masonry';
import * as portalKit from '../../../src/world/trials/portal';
import type * as StairDoor from '../../../src/world/trials/stairDoor';
import { MeshBoxes, rayChunks } from './rayChunks';

/** the masonry kit, where the tree has it (an A/B's commit before it pictures the portal alone) */
const KITS = import.meta.glob<typeof Masonry>('../../../src/world/trials/masonry.ts');
let masonry: typeof Masonry;

/** A wall's covers as an older commit laid them: a test of a point on its face. */
type CoversTest = (x: number, y: number) => boolean;

/** Whether (x, y) on `wall`'s face lies in what it must cover: by its shape's name (`coversAt`, #1506), or by
 *  the test an older commit laid it with (an A/B's other side). */
function coveredAt(wall: Masonry.LaidWall, x: number, y: number): boolean {
  const laid: unknown = wall.covers;
  if (typeof laid === 'function') return (laid as CoversTest)(x, y);
  return masonry.coversAt(wall, x, y);
}
/** the sunken stair's door wall laid as masonry, where the tree has it (round 25) */
const DOOR_KITS = import.meta.glob<typeof StairDoor>('../../../src/world/trials/stairDoor.ts');
/** the door wall's stone the canary leaves out: the west one at the ring's foot, where the hole was */
const DOOR_LEFT_OUT = 'door west course 3 stone 0';

/** What `lab masonry` is asked. */
export interface MasonryOptions { canary: boolean }

/** the drawn face's grid (m) */
const GRID = 0.02;
/** where a ray starts before the face, and how far it's sent (m) */
const CAST = { from: 0.6, reach: 1.2 } as const;
/** how far a stone's face may lie off where it's laid (m): out past it, back behind it (its wear and rounded edges) */
const FLUSH = { out: 0.008, back: 0.035 } as const;
/** a ray met this far before the face met a rock heaped in front (m) */
const IN_FRONT = 0.09;
/** how much of a wall may read open before it's a fault (cm²: a crease between two triangles) */
const TOLERANCE = 8;
/** how much of it may be broken through before it's a fault (cm²: the
 * tunnel's walls meet the arch's rim in a sliver) */
const THROUGH = 40;
/** the share of a stone's face that may read out of its place, or back of it, before the stone is (its worn edges
 *  and the rock heaped against it read so at their rims: a stone set out or back reads so over most of its face) */
const STONE_SHARE = 0.2;
/** the walls every place must have, as named where they're built */
const EXPECTED = [
  'tunnel portal', 'tunnel stair, south wall', 'tunnel stair, north wall',
  'tunnel stair up, step 0', 'tunnel steps down, step 0',
] as const;
/** the village's laid walls, read before he goes down (round 25) */
const VILLAGE_WALLS = ['sunken stair door'] as const;

/** A wall's face as drawn: cm² read flush, open (deeper than its mortar or nothing met), standing out of place, sunk
 *  behind its stone's face, and hidden by rock in front; where the worst of each lies. */
interface FaceRead {
  rays: number;
  flush: number;
  open: number;
  out: number;
  sunk: number;
  hidden: number;
  openAt: string;
  /** where the first open ray met the face, in the world (to picture it) */
  openPoint: Vec3 | null;
  outAt: string;
  sunkAt: string;
  /** cm² where another thing (the cavern's rock) breaks through the face, met before the stone, and by which */
  through: number;
  throughBy: string;
  /** where on the face the first ray met another thing before it */
  throughAt: string;
  /** the stone with the largest share of its face out of its place, and the one back of it */
  worstOut: [string, number];
  worstSunk: [string, number];
}

/** A wall's axes and origin in the world, from its holder's frame. */
function placed(wall: Masonry.LaidWall, mesh: Node): { origin: Vec3; across: Vec3; up: Vec3; out: Vec3 } {
  const m = mesh.matrixWorld;
  const at = (v: [number, number, number]): Vec3 => new Vec3(...v).applyMatrix4(m);
  const origin = at(wall.origin);
  const way = (v: [number, number, number]): Vec3 => new Vec3(...v).transformDirection(m);
  return { origin, across: way(wall.across), up: way(wall.up), out: way(wall.out) };
}

/** Which stone of a wall's layout covers (x, y) on its face, if any. */
function stoneAt(wall: Masonry.LaidWall, x: number, y: number): Masonry.LaidBlock | null {
  for (const block of wall.blocks) if (masonry.insideOutline(block.outline, x, y)) return block;
  return null;
}

/** The meshes a wall's holder draws it with: itself, or those under it. */
function meshesUnder(holder: Node): Mesh[] {
  const meshes: Mesh[] = [];
  holder.traverse((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });
  return meshes;
}

/** Whether an object and every one over it is shown. */
function shownAll(object: Node): boolean {
  for (let at: Node | null = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** The solid meshes shown in the place shown but the wall's own: what may break through its face. */
function othersShown(holder: Node): Mesh[] {
  const own = new Set<Node>();
  holder.traverse((object) => own.add(object));
  const meshes: Mesh[] = [];
  G.arena.shownGroup().traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || own.has(mesh) || !shownAll(mesh)) return;
    const material = mesh.material as { transparent?: boolean; depthWrite?: boolean };
    if (material.transparent || material.depthWrite === false) return;
    meshes.push(mesh);
  });
  return meshes;
}

/** A tally by stone's name, its three largest said. */
function most(tally: Map<string, number>): string {
  const sorted = [...tally.entries()].sort((p, q) => q[1] - p[1]).slice(0, 3);
  return sorted.map(([name, n]) => `${name} ${n}`).join(', ');
}

/** A wall's face as drawn, cast at `mesh` alone. */
function readFace(wall: Masonry.LaidWall, holder: Node): FaceRead {
  const frame = placed(wall, holder), stone = new MeshBoxes(rayChunks(meshesUnder(holder))), caster = new Raycaster();
  const into = frame.out.clone().negate();
  const read: FaceRead = {
    rays: 0, flush: 0, open: 0, out: 0, sunk: 0, hidden: 0, openAt: '', openPoint: null, outAt: '', sunkAt: '',
    worstOut: ['', 0], worstSunk: ['', 0], through: 0, throughBy: '', throughAt: '',
  };
  const others = new MeshBoxes(rayChunks(othersShown(holder))), throughBy = new Map<string, number>();
  const raysOn = new Map<string, number>();
  const outBy = new Map<string, number>(), sunkBy = new Map<string, number>(), openBy = new Map<string, number>();
  const tally = (by: Map<string, number>, name: string): void => {
    by.set(name, (by.get(name) ?? 0) + 1);
  };
  const cm2 = GRID * GRID * 1e4;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const block of wall.blocks) for (const [x, y] of block.outline) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = minY + GRID / 2; y < maxY; y += GRID) {
    for (let x = minX + GRID / 2; x < maxX; x += GRID) {
      if (!coveredAt(wall, x, y)) continue;
      read.rays++;
      const onFace = frame.origin.clone().addScaledVector(frame.across, x).addScaledVector(frame.up, y);
      const from = onFace.clone().addScaledVector(frame.out, CAST.from);
      caster.set(from, into);
      caster.near = 0;
      caster.far = CAST.reach;
      const hits = caster.intersectObjects(stone.along(from, into, CAST.reach), false);
      // (how far behind the wall's face it was met: before it below 0)
      const depth = hits.length ? hits[0].distance - CAST.from : Infinity;
      // (anything else met before the stone and near the face breaks through it: a rock behind poking out)
      const other = caster.intersectObjects(others.along(from, into, CAST.reach), false)[0];
      const otherDepth = other ? other.distance - CAST.from : Infinity;
      if (otherDepth < depth - 0.003 && otherDepth > -IN_FRONT - (stoneAt(wall, x, y)?.proud ?? 0)) {
        read.through += cm2;
        tally(throughBy, other.object.name || 'unnamed');
        const before = ((depth - otherDepth) * 100).toFixed(1);
        read.throughAt ||= `(${x.toFixed(2)}, ${y.toFixed(2)}), ${before} cm before it`;
        continue;
      }
      const block = stoneAt(wall, x, y), where = `(${x.toFixed(2)}, ${y.toFixed(2)})`;
      if (block) tally(raysOn, block.name);
      if (depth < -IN_FRONT - (block?.proud ?? 0)) {
        read.hidden += cm2;
      } else if (!block) {
        // (a joint: mortar at most)
        if (depth > wall.mortarBack + 0.012) {
          read.open += cm2;
          tally(openBy, `joint at y ${y.toFixed(2)}`);
          read.openAt ||= `${where} in a joint, ${(depth * 100).toFixed(1)} cm deep`;
        } else read.flush += cm2;
      } else if (depth < -block.proud - FLUSH.out) {
        read.out += cm2;
        tally(outBy, block.name);
        read.outAt ||= `${where} on ${block.name}, ${((-block.proud - depth) * 100).toFixed(1)} cm out`;
      } else if (depth > -block.proud + FLUSH.back) {
        const open = depth > wall.mortarBack + 0.012;
        if (open) {
          read.open += cm2;
          tally(openBy, block.name);
          read.openAt ||= `${where} on ${block.name}, ${(depth * 100).toFixed(1)} cm deep`;
          read.openPoint ??= onFace.clone();
        } else {
          read.sunk += cm2;
          tally(sunkBy, block.name);
          read.sunkAt ||= `${where} on ${block.name}, ${((depth + block.proud) * 100).toFixed(1)} cm back`;
        }
      } else read.flush += cm2;
    }
  }
  const worst = (by: Map<string, number>): [string, number] => [...by.entries()]
    .map(([name, n]): [string, number] => [name, n / (raysOn.get(name) ?? 1)])
    .reduce((p, q) => (q[1] > p[1] ? q : p), ['', 0] as [string, number]);
  read.throughBy = most(throughBy);
  read.worstOut = worst(outBy);
  read.worstSunk = worst(sunkBy);
  read.openAt += openBy.size ? `; most: ${most(openBy)}` : '';
  read.outAt += outBy.size ? `; most: ${most(outBy)}` : '';
  read.sunkAt += sunkBy.size ? `; most: ${most(sunkBy)}` : '';
  return read;
}

/** A picture from the free camera at `from`, looking at `to` (`underGround`: let below the ground's level). */
async function shot(lab: Lab, label: string, from: Vec3, to: Vec3, note: string,
  underGround = false): Promise<Pictured> {
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: masonry: the free camera never came on (a dev build has it)');
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  placeFreeCam(from, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)), underGround);
  await lab.step(4);
  const pictured = await lab.screen(label, [note]);
  setFreeCam(false);
  await lab.step(2);
  return pictured;
}

/** The tunnel's two stairs as a player comes to them, each from before its foot and over its treads: their treads are
 *  laid walls of their own (a step a wall, read from above), so a joint opened by a stone's worn edge shows here. */
async function stairShots(lab: Lab, walls: { mesh: Node; wall: Masonry.LaidWall }[]): Promise<Pictured[]> {
  const pictured: Pictured[] = [];
  const stairs = [
    { first: 'tunnel steps down, step 0', last: 'tunnel steps down, step 6', label: 'masonry-steps-down' },
    { first: 'tunnel stair up, step 0', last: 'tunnel stair up, step 10', label: 'masonry-stair-up' },
  ];
  for (const stair of stairs) {
    const first = walls.find(({ wall }) => wall.name === stair.first);
    const last = walls.find(({ wall }) => wall.name === stair.last);
    if (!first || !last) continue;
    const foot = treadMiddle(first.wall, first.mesh), head = treadMiddle(last.wall, last.mesh);
    const back = foot.clone().sub(head).setY(0).normalize();
    const from = foot.clone().addScaledVector(back, 1.6).add(new Vec3(0, 1.5, 0));
    pictured.push(await shot(lab, stair.label, from, head, `${stair.first.split(',')[0]} from its foot`));
  }
  return pictured;
}

/** The middle of a step's tread, as laid, in the world. */
function treadMiddle(wall: Masonry.LaidWall, mesh: Node): Vec3 {
  const frame = placed(wall, mesh);
  let x = 0, y = 0, count = 0;
  for (const block of wall.blocks) {
    for (const [px, py] of block.outline) {
      x += px;
      y += py;
      count++;
    }
  }
  return frame.origin.clone().addScaledVector(frame.across, x / count).addScaledVector(frame.up, y / count);
}

/** The laid walls of the places built, by their meshes. */
function laidWalls(): { mesh: Node; wall: Masonry.LaidWall }[] {
  const found: { mesh: Node; wall: Masonry.LaidWall }[] = [];
  G.scene.traverse((object) => {
    const walls = object.userData.masonry as Masonry.LaidWall[] | undefined;
    for (const wall of walls ?? []) found.push({ mesh: object, wall });
  });
  return found;
}

/** A wall's two reads as lines, and its faults. */
function wallRead(wall: Masonry.LaidWall, mesh: Node): { lines: string[]; faults: string[]; face: FaceRead } {
  const layout = masonry.readLayout(wall), face = readFace(wall, mesh), faults: string[] = [];
  const cm = (v: number): string => v.toFixed(0);
  const lines = [
    `${wall.name}: ${layout.stones} stones laid, overlapping ${cm(layout.overlap)} cm²` +
      `${layout.overlapAt ? ` (most: ${layout.overlapAt})` : ''}, ${layout.holes} cm² of holes wider than a joint` +
      `${layout.holeAt ? ` (first at ${layout.holeAt.map(v => v.toFixed(2)).join(', ')})` : ''}`,
    `  as drawn, ${face.rays} rays: flush ${cm(face.flush)} cm², open ${cm(face.open)}` +
      `${face.openAt ? ` (${face.openAt})` : ''}, standing out ${cm(face.out)}${face.outAt ? ` (${face.outAt})` : ''}` +
      `, sunk ${cm(face.sunk)}${face.sunkAt ? ` (${face.sunkAt})` : ''}, behind rock heaped before it ` +
      `${cm(face.hidden)}`,
    `  broken through by other things: ${cm(face.through)} cm²` +
      `${face.throughBy ? ` (${face.throughBy}; first at ${face.throughAt})` : ''}`,
  ];
  if (face.through > THROUGH) faults.push(`${cm(face.through)} cm² of its face is broken through (${face.throughBy})`);
  if (layout.overlap > 0) faults.push(`its stones overlap by ${cm(layout.overlap)} cm²`);
  if (layout.holes > 0) faults.push(`${layout.holes} cm² of its face is open wider than a joint`);
  if (face.open > TOLERANCE) faults.push(`as drawn ${cm(face.open)} cm² of it is open past its mortar`);
  const share = (worst: [string, number]): string => `${worst[0]}, ${Math.round(worst[1] * 100)}% of its face`;
  lines.push(`  the most of a stone out of its place: ${share(face.worstOut)}; back of it: ${share(face.worstSunk)}`);
  if (face.worstOut[1] > STONE_SHARE) faults.push(`as drawn ${share(face.worstOut)} stands out of its place`);
  if (face.worstSunk[1] > STONE_SHARE) faults.push(`as drawn ${share(face.worstSunk)} lies back of its place`);
  return { lines, faults, face };
}

/** The portal laid again beside the chamber's with the canary's faults, read, and taken away. */
function canaryPortal(stone: LitMaterial): { lines: string[]; caught: boolean } {
  const holder = new Node();
  G.scene.add(holder);
  Object.assign(masonry.MASONRY_CANARY, { slide: 0.06, leaveOut: true });
  try {
    const built = portalKit.buildPortal(holder, stone, new Node());
    holder.updateMatrixWorld(true);
    const wall = (built.stones.userData.masonry as Masonry.LaidWall[])[0];
    const { lines } = wallRead(wall, built.stones);
    for (const part of [built.stones, built.glyphs]) part.geometry.dispose();
    // (the slid stone by the layout, the stone left out by the face as drawn: each read must catch its own)
    const layout = masonry.readLayout(wall), face = readFace(wall, built.stones);
    const slid = layout.overlap > 0;
    const missing = face.worstSunk[0] === masonry.MASONRY_CANARY.leftOut && face.worstSunk[1] > STONE_SHARE;
    lines.push(`the slid voussoir: ${slid ? 'found' : 'unseen'}; the stone left out: ${missing ? 'found' : 'unseen'}`);
    return { lines: lines.map((line) => `canary: ${line}`), caught: slid && missing };
  } finally {
    Object.assign(masonry.MASONRY_CANARY, { slide: 0, leaveOut: false });
    holder.removeFromParent();
  }
}

/** The stair's door wall laid again with its stone at the ring's foot left out, read, and taken away: the face as
 *  drawn must find that stone back of its place. */
async function canaryDoor(stone: Mesh): Promise<{ lines: string[]; caught: boolean }> {
  const kit = Object.values(DOOR_KITS)[0];
  if (!kit) return { lines: ['canary: no door wall laid in this tree'], caught: false };
  const doorKit = await kit();
  const holder = new Node();
  G.scene.add(holder);
  Object.assign(masonry.MASONRY_CANARY, { leaveOut: true, leftOut: DOOR_LEFT_OUT });
  try {
    const wall = (stone.userData.masonry as Masonry.LaidWall[])[0];
    const ends = Math.max(...wall.blocks.flatMap((block) => block.outline.map((point) => Math.abs(point[0]))));
    const at = { face: wall.origin[2], foot: footOf(wall), ends: ends + wall.joint / 2 };
    const built = doorKit.buildDoorWall(stone.material as LitMaterial, at);
    holder.add(built);
    holder.updateMatrixWorld(true);
    const laid = (built.userData.masonry as Masonry.LaidWall[])[0];
    const face = readFace(laid, built);
    built.geometry.dispose();
    const missing = face.worstSunk[0] === DOOR_LEFT_OUT && face.worstSunk[1] > STONE_SHARE;
    const share = Math.round(face.worstSunk[1] * 100);
    return { lines: [`canary: the door wall's stone left out: ${missing ? 'found' : 'unseen'} `
      + `(back of its place most: ${face.worstSunk[0] || 'none'}, ${share}% of its face)`], caught: missing };
  } finally {
    Object.assign(masonry.MASONRY_CANARY, { leaveOut: false, leftOut: 'west spandrel 2' });
    holder.removeFromParent();
  }
}

/** The landing's height a wall's courses stand on: its lowest stone's foot. */
function footOf(wall: Masonry.LaidWall): number {
  return Math.min(...wall.blocks.flatMap((block) => block.outline.map((point) => point[1])));
}

/** The stair's door as a player comes down to it: from up the stair, and from three quarters either side on the
 *  landing. */
async function doorShots(lab: Lab, door: { mesh: Node; wall: Masonry.LaidWall }): Promise<Pictured[]> {
  const frame = placed(door.wall, door.mesh), foot = footOf(door.wall);
  const at = (across: number, up: number, out: number): Vec3 => frame.origin.clone()
    .addScaledVector(frame.across, across).addScaledVector(frame.up, foot + up).addScaledVector(frame.out, out);
  return [
    await shot(lab, 'masonry-stair-door', at(0, 1.7, 3.6), at(0, 1.3, 0), 'the stair\'s door from up the stair', true),
    await shot(lab, 'masonry-stair-door-west', at(1.2, 1.5, 1.2), at(-1.2, 1.4, 0),
      'its west side from three quarters on the landing, where the holes were', true),
    await shot(lab, 'masonry-stair-door-east', at(-1.2, 1.5, 1.2), at(1.2, 1.4, 0), 'its east side', true),
  ];
}

/** `lab masonry`: every laid wall of the Trials' places read as laid and as drawn. */
export async function masonryLaid(lab: Lab, options: MasonryOptions): Promise<Report> {
  await toVillage(lab);
  const kit = Object.values(KITS)[0] as (() => Promise<typeof Masonry>) | undefined;
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  if (kit) masonry = await kit();
  else lines.push('no laid masonry in this tree: its portal pictured alone');
  // (the village's laid walls first, read and pictured as he stands at the stair's head)
  lab.drawing = true;
  await lab.step(4);
  G.scene.updateMatrixWorld(true);
  const door = kit ? laidWalls().find(({ wall }) => wall.name === 'sunken stair door') : undefined;
  if (door) {
    const { lines: read, faults } = wallRead(door.wall, door.mesh);
    lines.push(...read);
    problems.push(...faults.map((fault) => `masonry: ${door.wall.name}: ${fault}`));
    if (options.canary) {
      const { lines: canary, caught } = await canaryDoor(door.mesh as Mesh);
      lines.push(...canary);
      if (!caught) problems.push('masonry: the canary\'s door stone left out wasn\'t caught');
    }
    moments.push(...await doorShots(lab, door));
  } else if (kit && Object.keys(DOOR_KITS).length) problems.push(`masonry: no wall "${VILLAGE_WALLS[0]}" laid`);
  await intoChamber(lab);
  await lab.step(4);
  G.scene.updateMatrixWorld(true);
  const walls = kit ? laidWalls().filter(({ wall }) => !(VILLAGE_WALLS as readonly string[]).includes(wall.name)) : [];
  for (const name of kit ? EXPECTED : []) {
    if (!walls.some(({ wall }) => wall.name === name)) problems.push(`masonry: no wall "${name}" laid`);
  }
  let openest: { name: string; open: number; at: Vec3; out: Vec3 } | null = null;
  for (const { mesh, wall } of walls) {
    const { lines: read, faults, face } = wallRead(wall, mesh);
    lines.push(...read);
    if (face.openPoint && face.open > (openest?.open ?? 0)) {
      openest = { name: wall.name, open: face.open, at: face.openPoint, out: placed(wall, mesh).out };
    }
    problems.push(...faults.map((fault) => `masonry: ${wall.name}: ${fault}`));
  }
  if (options.canary && kit) {
    const portal = walls.find(({ wall }) => wall.name === 'tunnel portal');
    if (portal) {
      const { lines: read, caught } = canaryPortal((portal.mesh as Mesh).material as LitMaterial);
      lines.push(...read, `canary: ${caught ? 'caught' : 'missed'} (a voussoir slid 6 cm, a course's stone left out)`);
      if (!caught) problems.push('masonry: the canary\'s slid voussoir and missing stone weren\'t both caught');
    }
  }
  const face = portalKit.PORTAL.z;
  moments.push(await shot(lab, 'masonry-portal', new Vec3(0, 2.6, face - 7.5), new Vec3(0, 2.9, face),
    'the tunnel portal from the chamber'));
  moments.push(await shot(lab, 'masonry-crown', new Vec3(0, 0.9, face - 3.5), new Vec3(0, 4.25, face),
    'looking up through the portal at the crown and the tunnel roof'));
  moments.push(await shot(lab, 'masonry-portal-close', new Vec3(-1.4, 1.9, face - 3.2), new Vec3(-0.2, 3.6, face),
    'the arch close up, from where Kenneth stood'));
  moments.push(await shot(lab, 'masonry-portal-side', new Vec3(3.6, 1.6, face - 2.4), new Vec3(1.8, 3.4, face),
    'the east jamb and spandrels from the side'));
  moments.push(...await stairShots(lab, walls));
  // (where a wall is open past its mortar, the worst of them close up, to see what the rays met)
  if (openest) {
    const from = openest.at.clone().addScaledVector(openest.out, 0.9).add(new Vec3(0.35, 0, 0.35));
    moments.push(await shot(lab, 'masonry-open', from, openest.at, `${openest.name}, where it's open past its mortar`));
  }
  return { text: lines.join('\n'), problems, moments };
}
