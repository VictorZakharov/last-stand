// `lab walkhands`: his hands through the chamber waking's walk out of the tunnel (round 24, Kenneth: "when he just
// starts to walk (cave cutscene), his right hand is inside the clothing", and the left hand to hang relaxed). The
// cutscene's clock is held a frame further each frame from before his first step to after his last
// (`holdChamberWake`), and at every frame each hand is read as drawn:
// - its points (the wrist, the knuckles and the fingers' and the thumb's last joints, as drawn) against
//   every shown mesh of his body and clothes but his arms and hands, placed as drawn (`placeVertices`): the nearest
//   triangle's face says how far out of its surface the point stands, under it a point inside the cloth;
// - its fingers' curl (the middle joints' bend, as `poseHand` sets it), held to a relaxed hand's.
// Its canaries push his right hand into his thigh (`--canary thigh`) and shut his left in a fist (`--canary fist`):
// each must be caught.
import { Ray, Triangle, Vec3, type Mesh, type Node } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { isShown, meshLabeller, placeVertices } from './geometry';
import { holdThroughDoor } from './housesDoor';
import { DOOR_FRAMES, stand } from './houses';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { acceptTrials, openRuins, trialsOf } from '../../../src/game/trialsQuest';
import { curlOf, RELAXED_CURL } from './sceneHands';
import type { Hand } from '../../../src/entities/models/hands';
import { holdChamberWake } from '../../../src/game/chamberWake';
import { CRACK, TRIALS_WAVE } from '../../../src/data/trials';

/** Its canaries: the right hand pushed into his thigh, the left shut in a fist. */
export type WalkHandsCanary = 'thigh' | 'fist';
/** What `lab walkhands` is asked. */
export interface WalkHandsOptions { canary: WalkHandsCanary | null }

/** the waking's clock read (s): from his peek's last seconds, before his first step, to after his last; the timeline's
 *  steps (s) */
const READ = { from: 5.0, to: 10.6, step: 1 / 60, window: 0.25 } as const;
/** each point of a hand read, its joint as drawn (the wrist, or a digit's joint: `f` the forefinger 0 to the little
 *  finger 3, `thumb`; `joint` its knuckle 0 to its last joint 2) and how far its skin stands round it (m) */
const POINTS = [
  { name: 'wrist', digit: null, joint: 0, skin: 0.025 },
  { name: 'forefinger\'s knuckle', digit: 0, joint: 0, skin: 0.014 },
  { name: 'forefinger\'s tip', digit: 0, joint: 2, skin: 0.009 },
  { name: 'middle finger\'s tip', digit: 1, joint: 2, skin: 0.009 },
  { name: 'little finger\'s knuckle', digit: 3, joint: 0, skin: 0.012 },
  { name: 'little finger\'s tip', digit: 3, joint: 2, skin: 0.008 },
  { name: 'thumb\'s tip', digit: 'thumb', joint: 2, skin: 0.009 },
] as const;
/** frames the waking is held at the read's start before it's read */
const SETTLE = 20;
/** the least room between a hand's skin and his clothes (m) */
const CLEAR = 0.015;
/** how far round the hands the clothes are read (m) */
const NEAR = 0.3;
/** a relaxed hand's curl (rad, the mean of its finger joints' turns as `curlOf` reads them: the open hang's about
 *  0.4, a fist about 1.6): softly curled, neither flat nor shut */
const RELAXED = { least: 0.2, most: RELAXED_CURL } as const;
/** the joints his arms and hands hang from, whose meshes are the arm's own */
const ARM_JOINTS = new Set(['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR']);
/** frames of the read pictured close round the right hand and the left (their times, s) */
const PICTURED = [5.9, 6.3, 6.7, 8.6, 10.2] as const;

/** the close-ups round each hand */
const CLOSE_RIGHT = { focus: 'handR', distance: 1.1 } as const;
const CLOSE_LEFT = { focus: 'handL', distance: 1.1 } as const;

/** A hand's read over the walk: its least room to his clothes, where and in what; its curl's range. */
interface HandRead {
  least: number; at: number; point: string; mesh: string; curlLeast: number; curlMost: number;
  /** the least room in each of the timeline's windows (m) */
  windows: number[];
}

/** Down the sunken stair into the chamber, still asleep, as `lab chamberwake` goes. */
async function intoChamber(lab: Lab): Promise<void> {
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  openRuins();
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: walkhands: the village has no stair');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the stair never took him down');
}

/** His shown meshes that aren't his arms' or hands' (the clothes and the body a hand may go into), with their labels. */
function clothesOf(root: Node, label: (mesh: Mesh) => string): { mesh: Mesh; label: string }[] {
  const found: { mesh: Mesh; label: string }[] = [];
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !isShown(mesh) || !mesh.geometry.attributes.position) return;
    const name = label(mesh);
    if (ARM_JOINTS.has(name.split('/')[0])) return;
    found.push({ mesh, label: name });
  });
  return found;
}

/** A hand's points as drawn: its wrist's joint and its digits' joints. */
function handPoints(wrist: Node, hand: Hand): Vec3[] {
  return POINTS.map((point) => {
    if (point.digit === null) return wrist.getWorldPosition(new Vec3());
    const digit = point.digit === 'thumb' ? hand.thumb : hand.f[point.digit];
    return digit.j[Math.min(point.joint, digit.j.length - 1)].getWorldPosition(new Vec3());
  });
}

/** how near two corners are taken for one in finding a mesh's edges (m): its vertices are split by their normals */
const WELD = 1e-4;
/** each geometry's openness, found once */
const openness = new WeakMap<object, boolean>();

/** Whether a mesh's surface is open (an edge of it bounds one face alone, corners welded by place): a hem, a skirt,
 *  a cape. Only a closed one has an inside; against an open one a point is judged by how far it is from it, as which
 *  side of a thin sheet the nearest face turns to flips from frame to frame (the ranger's tunic hem read his fingers
 *  8 cm in, then 15 cm out, a quarter second apart, his hands hanging clear of it). */
function isOpen(mesh: Mesh): boolean {
  const geometry = mesh.geometry;
  const known = openness.get(geometry);
  if (known !== undefined) return known;
  const position = geometry.attributes.position;
  const keyOf = (i: number): string => [position.getX(i), position.getY(i), position.getZ(i)]
    .map((value) => Math.round(value / WELD)).join(',');
  const keys = Array.from({ length: position.count }, (_unused, i) => keyOf(i));
  const index = geometry.index?.array as ArrayLike<number> | undefined;
  const corners = index ? index.length : position.count;
  const edges = new Map<string, number>();
  for (let at = 0; at + 2 < corners; at += 3) {
    const face = [0, 1, 2].map((k) => keys[index ? index[at + k] : at + k]);
    for (let k = 0; k < 3; k++) {
      const pair = [face[k], face[(k + 1) % 3]].sort().join('|');
      edges.set(pair, (edges.get(pair) ?? 0) + 1);
    }
  }
  const open = [...edges.values()].some((count) => count === 1);
  openness.set(geometry, open);
  return open;
}

/** the ways a point's inside is tried by (`isInside`): odd to the mesh's axes, so a ray meets no edge head on */
const RAY_WAYS = [new Vec3(0.83, 0.31, 0.47), new Vec3(-0.41, 0.73, 0.55), new Vec3(0.36, -0.52, -0.77)]
  .map((way) => way.normalize());

/** Whether `point` is inside a closed mesh placed as `placed`: an odd count of its faces met along most of
 *  `RAY_WAYS`. The nearest face's facing alone says so wrongly near an edge or a corner, where the face it finds turns
 *  away from the point while the point is outside (the mage's fingers read 30 cm into his hip's pouch, hanging by it). */
function isInside(point: Vec3, placed: Float32Array, index: ArrayLike<number> | undefined, corners: number): boolean {
  const a = new Vec3(), b = new Vec3(), c = new Vec3(), met = new Vec3();
  let odd = 0;
  for (const way of RAY_WAYS) {
    const ray = new Ray(point, way);
    let crossings = 0;
    for (let at = 0; at + 2 < corners; at += 3) {
      const i = index ? index[at] : at, j = index ? index[at + 1] : at + 1, k = index ? index[at + 2] : at + 2;
      a.set(placed[i * 3], placed[i * 3 + 1], placed[i * 3 + 2]);
      b.set(placed[j * 3], placed[j * 3 + 1], placed[j * 3 + 2]);
      c.set(placed[k * 3], placed[k * 3 + 1], placed[k * 3 + 2]);
      if (ray.intersectTriangle(a, b, c, false, met)) crossings++;
    }
    if (crossings % 2 === 1) odd++;
  }
  return odd * 2 > RAY_WAYS.length;
}

/** How far each point stands out of the nearest surface of the clothes (m, under it negative), and what it's nearest. */
function roomOf(points: Vec3[], clothes: { mesh: Mesh; label: string }[]): { room: number; mesh: string }[] {
  const best = points.map(() => ({ distance: Infinity, room: Infinity, mesh: '' }));
  const triangle = new Triangle(), near = new Vec3(), normal = new Vec3();
  for (const { mesh, label } of clothes) {
    const open = isOpen(mesh);
    const count = mesh.geometry.attributes.position.count;
    const placed = new Float32Array(count * 3);
    placeVertices(mesh, placed);
    const index = mesh.geometry.index?.array as ArrayLike<number> | undefined;
    const corners = index ? index.length : count;
    const nearest = points.map(() => ({ distance: Infinity, facingAway: false }));
    for (let at = 0; at + 2 < corners; at += 3) {
      const i = index ? index[at] : at, j = index ? index[at + 1] : at + 1, k = index ? index[at + 2] : at + 2;
      triangle.a.set(placed[i * 3], placed[i * 3 + 1], placed[i * 3 + 2]);
      if (!points.some((p) => p.distanceTo(triangle.a) < NEAR)) continue;
      triangle.b.set(placed[j * 3], placed[j * 3 + 1], placed[j * 3 + 2]);
      triangle.c.set(placed[k * 3], placed[k * 3 + 1], placed[k * 3 + 2]);
      triangle.getNormal(normal);
      points.forEach((p, n) => {
        const distance = triangle.closestPointToPoint(p, near).distanceTo(p);
        if (distance >= nearest[n].distance) return;
        nearest[n] = { distance, facingAway: normal.dot(near.sub(p).negate()) < 0 };
      });
    }
    // (inside only a closed mesh, and only where its rays say so: tried where the nearest face turns away alone)
    nearest.forEach(({ distance, facingAway }, n) => {
      if (distance === Infinity) return;
      const inside = !open && facingAway && isInside(points[n], placed, index, corners);
      const room = (inside ? -distance : distance) - POINTS[n].skin;
      if (room < best[n].room) best[n] = { distance, room, mesh: label };
    });
  }
  return best;
}

/** The canary planted after the model posed: his right forearm turned in onto his thigh, or his left hand shut. */
function plant(canary: WalkHandsCanary | null): void {
  const joints = G.player.model.joints!, hands = G.player.model.hands!;
  if (canary === 'thigh') {
    joints.shoulderR.rotation.z += 0.35;
    joints.body.updateMatrixWorld(true);
  }
  if (canary === 'fist') for (const finger of hands.L.f) finger.j.forEach((joint) => { joint.rotation.x = 1.6; });
}

/** Every frame of the walk read, both hands, and pictured close at a few moments. */
async function readWalk(
  lab: Lab, canary: WalkHandsCanary | null, moments: Pictured[],
): Promise<Record<'L' | 'R', HandRead>> {
  const joints = G.player.model.joints!;
  const label = meshLabeller(joints);
  const read = {
    L: { least: Infinity, at: 0, point: '', mesh: '', curlLeast: Infinity, curlMost: -Infinity, windows: [] },
    R: { least: Infinity, at: 0, point: '', mesh: '', curlLeast: Infinity, curlMost: -Infinity, windows: [] },
  } as Record<'L' | 'R', HandRead>;
  const hands = G.player.model.hands!;
  const pictured = new Set<number>();
  // (the waking begun at its read's start and let settle: its first frame is drawn before its pose is laid on)
  holdChamberWake(READ.from);
  await lab.step(SETTLE);
  for (let t = READ.from; t <= READ.to; t += READ.step) {
    holdChamberWake(t);
    await lab.step(1);
    plant(canary);
    const clothes = clothesOf(G.player.model.root, label);
    for (const side of ['L', 'R'] as const) {
      const wrist = side === 'L' ? joints.handL : joints.handR;
      const rooms = roomOf(handPoints(wrist, hands[side]), clothes);
      const window = Math.floor((t - READ.from) / READ.window + 1e-6);
      const least = Math.min(...rooms.map((room) => room.room));
      read[side].windows[window] = Math.min(read[side].windows[window] ?? Infinity, least);
      rooms.forEach((room, n) => {
        if (room.room >= read[side].least) return;
        Object.assign(read[side], { least: room.room, at: t, point: POINTS[n].name, mesh: room.mesh });
      });
      const curl = curlOf()?.[side] ?? 0;
      read[side].curlLeast = Math.min(read[side].curlLeast, curl);
      read[side].curlMost = Math.max(read[side].curlMost, curl);
    }
    const due = PICTURED.findIndex((at, k) => !pictured.has(k) && t >= at);
    if (due >= 0) {
      pictured.add(due);
      const notes = [`the walk at ${t.toFixed(2)} s`];
      const right = lab.picture(`right hand at ${t.toFixed(2)} s`, ['right', 'front'], notes, CLOSE_RIGHT);
      const left = lab.picture(`left hand at ${t.toFixed(2)} s`, ['left', 'front'], notes, CLOSE_LEFT);
      moments.push(right, left);
    }
  }
  holdChamberWake(null);
  return read;
}

/** A hand's lines and its rules. */
function judged(side: 'L' | 'R', read: HandRead, lines: string[], problems: string[]): void {
  const name = side === 'L' ? 'his left hand' : 'his right hand';
  const room = (read.least * 100).toFixed(1);
  lines.push(`${name}: ${room} cm from his clothes at the least (its ${read.point}, ${read.mesh}, at ${read.at.toFixed(2)} s);`
    + ` its fingers curled ${read.curlLeast.toFixed(2)} to ${read.curlMost.toFixed(2)}`);
  const cm = read.windows.map((least) => (least * 100).toFixed(1)).join(' ');
  lines.push(`  ${name}'s least room every ${READ.window} s from ${READ.from} s (cm): ${cm}`);
  if (read.least < CLEAR) problems.push(`${name}: ${room} cm from his clothes (${read.mesh}, at ${read.at.toFixed(2)} s)`);
  if (read.curlLeast < RELAXED.least || read.curlMost > RELAXED.most) {
    problems.push(`${name}: its fingers curled ${read.curlLeast.toFixed(2)} to ${read.curlMost.toFixed(2)}, not relaxed`);
  }
}

/** His hands through the waking's walk, and with a canary the fault it plants caught. */
export async function walkHands(lab: Lab, options: WalkHandsOptions): Promise<Report> {
  await toVillage(lab);
  if (!G.arena.rooms?.trials) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  lab.drawing = true;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  try {
    await intoChamber(lab);
    const read = await readWalk(lab, options.canary, moments);
    judged('R', read.R, lines, problems);
    judged('L', read.L, lines, problems);
  } finally {
    holdChamberWake(null);
    await toVillage(lab);
  }
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const want = options.canary === 'thigh' ? 'his right hand:' : 'his left hand: its fingers';
  const caught = problems.some((problem) => problem.startsWith(want));
  lines.push(`canary (${options.canary}): ${caught ? 'caught' : 'MISSED'}`);
  return { text: lines.join('\n'), problems: caught ? [] : [`canary ${options.canary}: went unseen`], moments };
}
