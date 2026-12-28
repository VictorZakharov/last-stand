// His shield over the arm that carries it as he runs (`lab stride`): how far any drawn point of that arm (his sleeve,
// his bracer, his glove, his hand, his pauldron) goes into the back of the shield, and his leg beside it. From the
// owner, of the Warrior running: "warrior arm clipping through shield". The shield's angle was the hand's, held steady
// in the world while the forearm leant with his body, and no measure read the one against the other.
import { Mesh, type Node, Quat, type SkinnedMesh, Vec3 } from './sceneApi.ts';
import { wristAngles } from '../../../src/entities/models/anatomy.ts';
import type { Joints } from '../../../src/entities/models/rig';

/** Where a part of him is deepest in his shield on a frame. */
export interface InShield {
  /** how far past the shield's back (m; less than 0, clear of it by so much) */
  into: number;
  /** the part of him that is, and how far it is from the shield's middle (m) */
  part: Part;
  from: number;
}

/** The arm that carries it, and his leg on that side with what hangs from his hips, where the shield is over any. */
export interface ShieldOver {
  arm: InShield;
  leg?: InShield;
  /** how far the nearest of his hand's drawn points is off the shield's back (m; less than 0, in it) */
  fistOff: number;
  /** how the drawn hand turns on his forearm (deg: `wristAngles`) */
  wrist: { pronation: number; flexion: number; radial: number };
}

type Part = 'hand' | 'forearm' | 'upper arm' | 'thigh' | 'shin' | 'skirts';
const LEG: readonly Part[] = ['thigh', 'shin', 'skirts'];

/** the shield's own shape (its units, its face along +z: `models/warrior.ts`): its planks' radius and the depth of
 *  their back, its boss, a hollow dome over the fist (its radius, how far its inside stands out before its edge and
 *  where that edge is), and its rim's circle, thickness and depth */
const PLANKS = { radius: 0.315, back: -0.015 };
const BOSS = { radius: 0.09, deep: 0.055, at: 0.015 };
const RIM = { radius: 0.325, thick: 0.02, at: 0.01 };
/** one drawn point is read of those within a cube this wide (a mesh's own units): the arm has some 20,000 */
const CELL = 0.012;
/** the canary's shield, drawn this far in over his arm (its own units), must read at least this much deeper (m) */
const CANARY_IN = 0.06, CANARY_DEEPER = 0.05;

const _at = new Vec3();

/** The points of a mesh that are read, and the part of him each is on: found once a mesh. */
const known = new WeakMap<Mesh, { point: number; part: Part }[]>();

/** The part of him `node` is of or hangs from, none if it is one that isn't read (his trunk, his right side). */
function partOf(node: Node | null, joints: Joints): Part | undefined {
  for (let at = node; at; at = at.parent) {
    if (at === joints.handL) return 'hand';
    if (at === joints.elbowL) return 'forearm';
    if (at === joints.shoulderL || at.name.startsWith('deltL')) return 'upper arm';
    if (at === joints.kneeL) return 'shin';
    if (at === joints.thighL) return 'thigh';
    if (at === joints.thighR || at === joints.spine) return undefined;
    if (at === joints.hips) return 'skirts';
  }
  return undefined;
}

/** One of a mesh's drawn points in each small cube of it. */
function thinned(mesh: Mesh): number[] {
  const at = mesh.geometry.attributes.position;
  const cells = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    cells.set([at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v / CELL)).join(), i);
  }
  return [...cells.values()];
}

function pointsOf(mesh: Mesh, joints: Joints): { point: number; part: Part }[] {
  const found = known.get(mesh);
  if (found) return found;
  const corners = thinned(mesh);
  const skinned = mesh as SkinnedMesh;
  const points: { point: number; part: Part }[] = [];
  if (skinned.isSkinnedMesh) {
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    const parts = skinned.skeleton.bones.map((bone) => partOf(bone, joints));
    for (const point of corners) {
      const shares = [0, 1, 2, 3].map((k) => skinWeight.getComponent(point, k));
      const part = parts[skinIndex.getComponent(point, shares.indexOf(Math.max(...shares)))];
      if (part) points.push({ point, part });
    }
  } else {
    const part = partOf(mesh, joints);
    if (part) for (const point of corners) points.push({ point, part });
  }
  known.set(mesh, points);
  return points;
}

/** The depth of the shield's back `across` from its middle, in its own units: none past its rim. */
function backAt(across: number): number | undefined {
  const off = Math.abs(across - RIM.radius);
  const rim = off < RIM.thick ? RIM.at - Math.sqrt(RIM.thick ** 2 - off ** 2) : undefined;
  if (across > PLANKS.radius) return rim;
  if (across < BOSS.radius) return BOSS.at + BOSS.deep * Math.sqrt(1 - (across / BOSS.radius) ** 2);
  return Math.min(PLANKS.back, rim ?? PLANKS.back);
}

/** How his left arm and his left leg lie behind the shield he carries now, `hand` his left as drawn (on its wrist's
 *  joint): none if he carries none. */
export function shieldOver(root: Node, joints: Joints, hand: Node = joints.handL): ShieldOver | undefined {
  const shield = joints.handL.getObjectByName('shield');
  if (!shield?.visible) return undefined;
  root.updateMatrixWorld(true);
  const into = shield.matrixWorld.clone().invert();
  const scale = shield.getWorldScale(new Vec3()).x;
  let arm: InShield | undefined, leg: InShield | undefined;
  let fistOff = Infinity;
  const read = (node: Node) => {
    if (node === shield || !node.visible) return;
    for (const child of node.children) read(child);
    if (!(node instanceof Mesh)) return;
    const points = pointsOf(node, joints);
    if (!points.length) return;
    const skinned = node as unknown as SkinnedMesh;
    if (skinned.isSkinnedMesh) skinned.skeleton.update();
    for (const { point, part } of points) {
      if (skinned.isSkinnedMesh) skinned.getVertexPosition(point, _at);
      else _at.fromBufferAttribute(node.geometry.attributes.position, point);
      _at.applyMatrix4(node.matrixWorld).applyMatrix4(into);
      const from = Math.hypot(_at.x, _at.y);
      const back = backAt(from);
      if (back === undefined) continue;
      const deep = (_at.z - back) * scale;
      if (part === 'hand') fistOff = Math.min(fistOff, -deep);
      if (LEG.includes(part)) {
        if (!leg || deep > leg.into) leg = { into: deep, part, from: from * scale };
      } else if (!arm || deep > arm.into) arm = { into: deep, part, from: from * scale };
    }
  };
  read(root);
  if (!arm) throw new Error('no part of the arm that carries his shield was found over it');
  const onForearm = joints.elbowL.getWorldQuaternion(new Quat()).invert().multiply(hand.getWorldQuaternion(new Quat()));
  return { arm, leg, fistOff, wrist: wristAngles(onForearm, true) };
}

/** The canary: the shield drawn in over his arm for one measure, held off his fist for another, and back. What each
 *  read, or none if he carries no shield. */
export function shieldCanary(root: Node, joints: Joints): string | undefined {
  const shield = joints.handL.getObjectByName('shield');
  if (!shield?.visible) return undefined;
  const cm = (deep: number) => (deep * 100).toFixed(1);
  const readAt = (out: number): ShieldOver => {
    shield.translateZ(out);
    const read = shieldOver(root, joints)!;
    shield.translateZ(-out);
    return read;
  };
  const was = readAt(0);
  const over = readAt(-CANARY_IN).arm.into, off = readAt(CANARY_IN).fistOff;
  shield.updateWorldMatrix(true, true);
  const said = `his shield drawn in over his arm: ${cm(over)} cm into it from ${cm(was.arm.into)}; held off his fist: `
    + `${cm(off)} cm off it from ${cm(was.fistOff)}`;
  const seen = over - was.arm.into >= CANARY_DEEPER && off - was.fistOff >= CANARY_DEEPER;
  return `${seen ? 'caught' : 'missed'}, ${said}`;
}
