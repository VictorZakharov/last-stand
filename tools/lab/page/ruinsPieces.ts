// `lab trialrocks`' read of the ruins behind the hall as built (round 26, Kenneth's screenshots: "rocks and stones
// in the ruins are just floating in the air", a stack of cut blocks over the stair's hole, a loose block hanging over
// it, a broken pillar in the grass). Every solid piece the ruins lay (`RUINS_LAID` in src/world/places/ruins.ts, dev
// builds: the village merges its still meshes as its build ends) is read by rays down from its foot (its points within
// `FOOT` of its lowest) onto the other pieces and the village's ground (level at 0 but over the stair's hole): it rests
// where some of its foot is within `REST` of what's under it, and a piece none of whose foot is is in the air. The
// lanterns' iron hangs from its post or wall and is left out. Its canary lifts one block of the colonnade's stub
// `CANARY_LIFT` m: it must be found.
import type { Lab, Pictured } from './lab';
import { Box3, Mesh, Raycaster, Vec3, type Geometry } from './sceneApi.ts';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { holdHour } from '../../../src/game/clock';
import { stairHole } from '../../../src/data/trials';
import { RUINS_LAID } from '../../../src/world/places/ruins';
import { STAIR_BED } from '../../../src/world/trials/stair';

/** a piece's foot: its points within this of its lowest (m), at most `FOOT_POINTS` of them */
const FOOT = 0.04;
const FOOT_POINTS = 32;
/** how far over a foot's point its ray down starts (m: over what it's sunk into), and how deep a piece may be sunk
 *  into what's under it (m: a surface met higher over its foot than that stands beside it, not under it) */
const OVER = 0.6;
const SINK = 0.6;
/** the most a resting piece's foot may stand over what's under it (m: a coursed block is laid 2 cm short of its
 *  course, its joint, and its worn underside chipped up to 2.5 cm more) */
const REST = 0.045;
/** how far the canary lifts a piece (m) */
const CANARY_LIFT = 0.08;
/** how many pieces in the air a problem names, and how many are pictured */
const NAMED = 12;
const PICTURED = 6;
/** where a piece is pictured from: off its middle (m), at noon */
const LOOK_FROM = new Vec3(2.6, 1.9, 2.6);

/** One piece's read: where its middle is, how big, and its least gap under its foot (m), or null over nothing. */
interface PieceRead { index: number; middle: Vec3; size: Vec3; gap: number | null }

/** A piece as a mesh of its own, standing where it was built (its geometry is placed in the world). */
function asMesh(geometry: Geometry, material: Mesh['material']): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.updateMatrixWorld(true);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return mesh;
}

/** The points of `geometry` within `FOOT` of its lowest, at most `FOOT_POINTS` of them. */
function footOf(geometry: Geometry): Vec3[] {
  const position = geometry.attributes.position, all: Vec3[] = [];
  let lowest = Infinity;
  for (let i = 0; i < position.count; i++) {
    const point = new Vec3(position.getX(i), position.getY(i), position.getZ(i));
    all.push(point);
    lowest = Math.min(lowest, point.y);
  }
  const foot = all.filter((point) => point.y <= lowest + FOOT);
  const every = Math.max(1, Math.floor(foot.length / FOOT_POINTS));
  return foot.filter((_point, i) => i % every === 0);
}

/** The village's ground's height under (x, z): level at 0, and in the stair's hole the stair's bed, which its steps
 *  and walls go down to under its landing. */
function groundAt(x: number, z: number): number {
  const [x0, z0, x1, z1] = stairHole();
  return x > x0 && x < x1 && z > z0 && z < z1 ? STAIR_BED : 0;
}

/** The least gap under `piece`'s foot onto `others` and the ground (m), or null over nothing. */
function gapUnder(piece: Mesh, others: Mesh[], ray: Raycaster): number | null {
  let least: number | null = null;
  const down = new Vec3(0, -1, 0), from = new Vec3();
  for (const point of footOf(piece.geometry)) {
    ray.set(from.copy(point).setY(point.y + OVER), down);
    const hit = ray.intersectObjects(others, false).find((met) => met.point.y <= point.y + SINK);
    const ground = groundAt(point.x, point.z);
    const under = Math.max(hit ? hit.point.y : -Infinity, ground <= point.y + SINK ? ground : -Infinity);
    if (under === -Infinity) continue;
    const gap = point.y - under;
    if (least === null || gap < least) least = gap;
  }
  return least;
}

/** A read in words. */
const said = (read: PieceRead): string => {
  const at = `(${read.middle.x.toFixed(2)}, ${read.middle.y.toFixed(2)}, ${read.middle.z.toFixed(2)})`;
  const size = `${read.size.x.toFixed(2)}x${read.size.y.toFixed(2)}x${read.size.z.toFixed(2)} m`;
  const gap = read.gap === null ? 'over nothing' : `${(read.gap * 100).toFixed(1)} cm up`;
  return `piece ${read.index} at ${at}, ${size}, ${gap}`;
};

/** Whether a read rests. */
const rests = (read: PieceRead): boolean => read.gap !== null && read.gap <= REST;

/** Every piece of the ruins read against what's under it; with `lifted`, that piece moved up `CANARY_LIFT` m. */
function readPieces(lifted: number | null): PieceRead[] {
  const pieces = RUINS_LAID.pieces.map((piece, index) => {
    const geometry = index === lifted ? piece.geometry.clone().translate(0, CANARY_LIFT, 0) : piece.geometry;
    return { index, hangs: piece.hangs, mesh: asMesh(geometry, piece.mesh.material) };
  });
  const ray = new Raycaster();
  const reads: PieceRead[] = [];
  for (const piece of pieces) {
    if (piece.hangs) continue;
    const box = new Box3().setFromBufferAttribute(piece.mesh.geometry.attributes.position);
    const reach = box.clone();
    reach.min.y -= 1;
    // (a piece is under this one only if it reaches lower than its middle: a block laid on it is never what holds it
    // up, and a stone cut along an arch's back reaches lower than the voussoir it lies on)
    const middleY = (box.min.y + box.max.y) / 2;
    const under = (other: Mesh): boolean => other.geometry.boundingBox!.min.y < middleY;
    const others = pieces.filter((other) => other !== piece && other.mesh.geometry.boundingBox!.intersectsBox(reach))
      .map((other) => other.mesh).filter(under);
    reads.push({ index: piece.index, middle: box.getCenter(new Vec3()), size: box.getSize(new Vec3()),
      gap: gapUnder(piece.mesh, others, ray) });
  }
  return reads;
}

/** The piece the canary lifts: the colonnade stub's lowest block standing on the ground (the first such east of the
 *  stair). */
function canaryPiece(reads: readonly PieceRead[]): number | null {
  const onGround = reads.filter((read) => read.middle.x > 5 && read.gap !== null && Math.abs(read.gap) < 0.01
    && read.middle.y - read.size.y / 2 < 0.05 && read.size.y > 0.3 && read.size.y < 0.5);
  return onGround[0]?.index ?? null;
}

/** The ruins' pieces read as built, into `lines` and `problems`; with `canary` one lifted, which must be found. */
export function readRuinsPieces(canary: boolean, lines: string[], problems: string[]): PieceRead[] {
  if (!RUINS_LAID.pieces.length) {
    problems.push('ruins: no pieces recorded (a dev build records them as the village builds the ruins)');
    return [];
  }
  const reads = readPieces(null);
  const inAir = reads.filter((read) => !rests(read)).sort((a, b) => (b.gap ?? 9) - (a.gap ?? 9));
  const hung = RUINS_LAID.pieces.length - reads.length;
  lines.push(`ruins: ${reads.length} pieces read (${hung} of the lanterns' iron hanging, left out); `
    + `${inAir.length} in the air`);
  for (const read of inAir.slice(0, NAMED)) lines.push(`  ${said(read)}`);
  if (inAir.length) {
    problems.push(`ruins: ${inAir.length} pieces in the air: ${inAir.slice(0, NAMED).map(said).join('; ')}`);
  }
  if (!canary) return inAir;
  const lifted = canaryPiece(reads);
  if (lifted === null) {
    problems.push('ruins canary: no block of the colonnade\'s stub found standing on the ground to lift');
    return inAir;
  }
  const read = readPieces(lifted).find((each) => each.index === lifted) as PieceRead;
  const caught = !rests(read);
  lines.push(`ruins canary: ${said(read)}, lifted ${CANARY_LIFT} m, ${caught ? 'caught' : 'missed'}`);
  if (!caught) problems.push('ruins: canary missed');
  return inAir;
}

/** The first `PICTURED` of `inAir` pictured close by the free camera, at noon (the game frozen meanwhile). */
export async function pictureRuinsPieces(lab: Lab, inAir: readonly PieceRead[]): Promise<Pictured[]> {
  if (!inAir.length) return [];
  const shots: Pictured[] = [];
  holdHour(12);
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trialrocks: the free camera never came on (a dev build has it)');
  try {
    for (const read of inAir.slice(0, PICTURED)) {
      const eye = read.middle.clone().add(LOOK_FROM);
      const dx = read.middle.x - eye.x, dy = read.middle.y - eye.y, dz = read.middle.z - eye.z;
      placeFreeCam(eye, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      await lab.step(4);
      shots.push(await lab.screen(`ruins-piece-${read.index}`, [`in the air: ${said(read)}`]));
    }
  } finally {
    setFreeCam(false);
  }
  await lab.step(2);
  return shots;
}
