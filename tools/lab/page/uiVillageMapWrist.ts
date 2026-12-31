// tools/lab ui `villageMapHeld`'s wrists: where a bare forearm meets his hand as he holds the map, the forearm's skin
// at the hand's own rim (`WRIST_TOP` in `handShape.ts`, where the hand's surface is cut off flat) posed as drawn,
// against where the hand itself carries those points. From play, of the mage holding the map: "do you see that mage's
// hands are twisted and disconnected from forearm": his hands are turned 160 to 190 degrees on his forearms there, and
// his bare forearm took that turn over 6 cm at the wrist (a leather cuff's chain, `wristBent`), a third of it where
// the hand's rim is: the rim stood out of the arm, and the skin above it was wrung. A bare forearm's chain is
// `forearmRolled`'s (`wrist.ts`: the roll along the forearm, the bend at the wrist), its joints named `bare`.
// Its canary turns each of those joints a third of the way it's turned, the old chain's share at the rim.
import { Mat4, Quat, Vec3 } from './sceneApi.ts';
import type { Node, SkinnedMesh } from './sceneApi.ts';
import { WRIST_TOP } from '../../../src/entities/models/handShape';
import type { Lab } from './lab';
import type { TouchFound } from './uiTouch';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_WRIST_CANARY = {
  name: 'his forearm apart from his hand',
  what: 'each bare forearm joint turned a third of its way',
};

/** a bare forearm's joints (`wrist.ts`' `Wrist.bare`), by side */
const BARE_JOINT = /^bare([LR])\d+$/;
/** the most a point of the forearm at the rim may lie from where the hand carries it (m) */
const APART_MOST = 0.004;
/** the share of each bare joint's turn the canary leaves it */
const CANARY_SHARE = 1 / 3;

/** One side's read: the points read, and how far they lie from the hand's carrying of them at most and on average. */
interface WristRead {
  side: string;
  points: number;
  most: number;
  mean: number;
}

/** A skinned mesh of his bound to a bare forearm's joints, the side's last of them, and the side's drawn hand. */
interface BareMesh {
  mesh: SkinnedMesh;
  side: string;
  last: number;
  joints: number[];
  hand: Node;
}

/** His skinned meshes whose points a bare forearm's joints carry (a skeleton is shared by many meshes, and names
 *  them all). */
function bareMeshes(root: Node, hands: Record<string, Node>): BareMesh[] {
  const found: BareMesh[] = [];
  root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    const bones = mesh.skeleton.bones;
    for (const side of ['L', 'R']) {
      const joints = bones.flatMap((bone, at) => (BARE_JOINT.exec(bone.name)?.[1] === side ? [at] : []));
      if (joints.length === 0 || !carriedBy(mesh, joints)) continue;
      const last = joints.reduce((best, at) => (jointNumber(bones[at]) > jointNumber(bones[best]) ? at : best));
      found.push({ mesh, side, last, joints, hand: hands[side] });
    }
  });
  return found;
}

const jointNumber = (bone: Node): number => Number(bone.name.slice(5));

/** The drawn hand's frame in the world, its size left out: where the bare chain's last joint stands as the hand is
 *  turned, and what the canary leaves where it is (the last joint's own frame turns with every joint planted). */
function handFrame(hand: Node): Mat4 {
  const at = new Vec3();
  const turn = new Quat();
  const size = new Vec3();
  hand.matrixWorld.decompose(at, turn, size);
  return new Mat4().compose(at, turn, new Vec3(1, 1, 1));
}

/** whether any point of `mesh` is carried by any of `joints` */
function carriedBy(mesh: SkinnedMesh, joints: number[]): boolean {
  const indices = mesh.geometry.attributes.skinIndex.array as ArrayLike<number>;
  const weights = mesh.geometry.attributes.skinWeight.array as ArrayLike<number>;
  for (let k = 0; k < weights.length; k++) {
    if (weights[k] > 0 && joints.includes(indices[k])) return true;
  }
  return false;
}

/** A mesh's points as drawn (`drawn`), as the hand alone would carry them (`carried`), and each one's height up the
 *  forearm from the wrist (`heights`), all in the bones' own world. */
interface Carried {
  drawn: Vec3[];
  carried: Vec3[];
  heights: number[];
}

/** `bare`'s points each as drawn and as its hand alone carries it. A point drawn is the sum of its bones' carrying of
 *  it by its weights, read before the mesh's own matrix, which through his eyes puts his arms in the arms' view and
 *  not where his joints are; the hand's carrying is the drawn hand's frame as the last bare joint was bound (the
 *  hand's whole turn on the wrist joint), and a point's height is read off where the hand
 * carries it, in the hand's frame there (which runs down its
 *  -y), so the fault being read doesn't move it. */
function carriedPoints(bare: BareMesh): Carried {
  const { mesh, last } = bare;
  const { bones, boneInverses } = mesh.skeleton;
  const position = mesh.geometry.attributes.position;
  const indices = mesh.geometry.attributes.skinIndex.array as ArrayLike<number>;
  const weights = mesh.geometry.attributes.skinWeight.array as ArrayLike<number>;
  const carry = bones.map((bone, at) => new Mat4().multiplyMatrices(bone.matrixWorld, boneInverses[at])
    .multiply(mesh.bindMatrix));
  const hand = handFrame(bare.hand);
  const byHand = new Mat4().multiplyMatrices(hand, boneInverses[last]).multiply(mesh.bindMatrix);
  const inHand = hand.clone().invert();
  const rest = new Vec3();
  const part = new Vec3();
  const points: Carried = { drawn: [], carried: [], heights: [] };
  for (let i = 0; i < position.count; i++) {
    rest.fromBufferAttribute(position, i);
    const carried = rest.clone().applyMatrix4(byHand);
    const drawn = new Vec3();
    for (let k = 0; k < 4; k++) {
      const weight = weights[i * 4 + k];
      if (weight > 0) drawn.addScaledVector(part.copy(rest).applyMatrix4(carry[indices[i * 4 + k]]), weight);
    }
    points.drawn.push(drawn);
    points.carried.push(carried);
    points.heights.push(part.copy(carried).applyMatrix4(inHand).y);
  }
  return points;
}

/** The mesh's triangles' corners, three a triangle. */
function cornersOf(mesh: SkinnedMesh): ArrayLike<number> {
  const index = mesh.geometry.index;
  if (index) return index.array as ArrayLike<number>;
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i);
}

/** How far `bare`'s surface lies from where its hand carries it at the hand's rim (`rim` m up the forearm from the
 *  wrist): where each of its triangles' edges crosses the rim's height, both read along the edge as it's drawn (the
 *  tube's rings lie at the wrist and 7 cm up it, none at the rim). */
function readBare(bare: BareMesh, rim: number): number[] {
  const { drawn, carried, heights } = carriedPoints(bare);
  const corners = cornersOf(bare.mesh);
  const apart: number[] = [];
  const onDrawn = new Vec3();
  const onCarried = new Vec3();
  for (let t = 0; t + 2 < corners.length; t += 3) {
    for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
      const a = corners[t + from];
      const b = corners[t + to];
      if ((heights[a] - rim) * (heights[b] - rim) >= 0) continue;
      const share = (rim - heights[a]) / (heights[b] - heights[a]);
      onDrawn.lerpVectors(drawn[a], drawn[b], share);
      onCarried.lerpVectors(carried[a], carried[b], share);
      apart.push(onDrawn.distanceTo(onCarried));
    }
  }
  return apart;
}

/** Each bare joint of `meshes` turned `share` of its way, its turns kept to put back. */
function turnShare(meshes: BareMesh[], share: number): Map<Node, Quat> {
  const kept = new Map<Node, Quat>();
  for (const { mesh, joints } of meshes) {
    for (const at of joints) {
      const bone = mesh.skeleton.bones[at];
      if (kept.has(bone)) continue;
      kept.set(bone, bone.quaternion.clone());
      bone.quaternion.copy(new Quat().slerp(bone.quaternion, share));
    }
  }
  return kept;
}

/** His bare wrists read as he holds the map now; with `plant`, each bare joint turned a third of its way first. */
function wristsRead(lab: Lab, plant: boolean): WristRead[] {
  const root = lab.model.root;
  const hands = lab.model.hands;
  if (!hands) throw new Error('villageMapHeld: his wrists: he has no hands to read');
  const meshes = bareMeshes(root, { L: hands.L.vis, R: hands.R.vis });
  const scale = hands.L.vis.scale.x;
  const kept = plant ? turnShare(meshes, CANARY_SHARE) : new Map<Node, Quat>();
  root.updateMatrixWorld(true);
  try {
    return ['L', 'R'].map((side) => {
      const apart = meshes.filter((bare) => bare.side === side).flatMap((bare) => readBare(bare, WRIST_TOP * scale));
      const most = apart.reduce((top, each) => Math.max(top, each), 0);
      const mean = apart.reduce((sum, each) => sum + each, 0) / Math.max(1, apart.length);
      return { side, points: apart.length, most, mean };
    });
  } finally {
    for (const [bone, turn] of kept) bone.quaternion.copy(turn);
    root.updateMatrixWorld(true);
  }
}

const mm = (metres: number): string => `${(metres * 1000).toFixed(1)} mm`;

/** What the reads say, and what of it is wrong. */
function wristsFound(reads: WristRead[]): TouchFound {
  if (reads.every((read) => read.points === 0)) {
    return { lines: ['  his wrists: no bare forearm (a cuff or a wrap over each)'], problems: [] };
  }
  const said = reads.map((read) => `${read.side} ${mm(read.most)} at the most, ${mm(read.mean)} on average`
    + ` (${read.points} points)`);
  const lines = [`  his bare forearm at the hand's rim, from where the hand carries it: ${said.join('; ')}`];
  const problems = reads.filter((read) => read.most > APART_MOST).map((read) => `villageMapHeld: `
    + `${VILLAGE_MAP_WRIST_CANARY.name}: his ${read.side} forearm's skin at the hand's rim lies ${mm(read.most)} from`
    + ` where the hand carries it (${mm(APART_MOST)} at the most)`);
  return { lines, problems };
}

/** His bare wrists read as he holds the map; with the canary, again with each bare joint turned a third of its way. */
export function villageMapWristCheck(canary: boolean, lab: Lab): TouchFound {
  const found = wristsFound(wristsRead(lab, false));
  if (!canary || found.lines[0].includes('no bare forearm')) return found;
  const planted = wristsFound(wristsRead(lab, true));
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
