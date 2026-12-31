// The people of Odo's memory acting (people.ts builds them): stood, run, knelt, a tool or a torch in the hand, the horn
// at the lips. Posed anew each frame from the film's own time, so a harness that holds the film at a moment sees the
// frame a player sees; a cut settles them where the new shot has them.
import { IN_CROWD } from '../../engine/globals';
import { AdditiveBlending, Color, DoubleSide, LitMaterial, mergeGeometries, Mesh, Node, Quat, UnlitMaterial, Vec2, Vec3, type Geometry, type Material }
  from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { nearGlow } from '../../core/effectGlow';
import { steel, pbrMaterialMaps, wood } from '../../core/textures';
import { FOOT_H } from '../../entities/models/ik';
import { hold, poseHand, seatHeld } from '../../entities/models/hands';
import { groundFeet, updateJoints } from '../../entities/models/rig';
import { clamp, lerp } from '../../util';
import type { Body, Doing } from '../castle/folk';
import { keepApart } from '../rooms';
import { buildHorn, onHorn } from './horn';

export type Tool = 'torch' | 'fork' | 'hammer' | 'axe' | 'sword' | 'lantern' | 'pan';

/** How one of them stands or goes at a moment. Places in the set's frame (m), hands in his own (ahead, to his left, up:
 *  m, for a man of the rig's height). */
export interface Act {
  x: number; z: number; up?: number;
  /** the way he faces (rad, 0 to +z) */
  facing: number;
  /** where in his run he is (rad), if he runs, and how hard (1 a run, 0.5 a walk) */
  stride?: number; pace?: number;
  lean?: number; turn?: number; nod?: number;
  /** how far down he crouches (m) */
  sink?: number;
  left?: readonly [ahead: number, left: number, up: number];
  right?: readonly [ahead: number, left: number, up: number];
  /** which way what's in his right hand points, in his own frame (up unless given) */
  aim?: readonly [ahead: number, left: number, up: number];
  look?: Vec3;
  /** the horn: 0 held low before him, 1 at his lips */
  horn?: number;
}

interface PropMats { wood: LitMaterial; steel: LitMaterial; dark: LitMaterial; flame: UnlitMaterial; halo: UnlitMaterial }
let mats: PropMats | null = null;
function propMats(): PropMats {
  if (mats) return mats;
  const plate = pbrMaterialMaps(steel(), 1, 0.5);
  return (mats = {
    wood: new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), color: 0x8a6a4c }),
    steel: new LitMaterial({ ...plate, color: 0xb4bac2, metalness: 0.8, roughness: 0.35 }),
    dark: new LitMaterial({ ...plate, color: 0x33343a, metalness: 0.6, roughness: 0.55 }),
    flame: nearGlow(new UnlitMaterial({ color: new Color(0xff9a35).multiplyScalar(2.6), transparent: true, opacity: 0.92, blending: AdditiveBlending,
      depthWrite: false, side: DoubleSide })),
    halo: nearGlow(new UnlitMaterial({ color: new Color(0xffe2a0).multiplyScalar(3.2), transparent: true, opacity: 0.9, blending: AdditiveBlending,
      depthWrite: false, side: DoubleSide })),
  });
}

/** what's shared by every tool of a kind */
const made = new Map<string, Geometry>();
const once = (name: string, make: () => Geometry): Geometry => {
  const have = made.get(name) ?? make();
  made.set(name, have);
  return have;
};

/** A flame, its foot at the origin: a tongue about a paler heart, `userData.flame` its share of a torch's. */
function flameOf(size: number): Node {
  const M = propMats(), node = new Node();
  const tongue = (wide: number, high: number): Geometry => shapes.lathe([[0, 0], [0.55, 0.12], [0.72, 0.28], [0.52, 0.55], [0.22, 0.82], [0, 1]]
    .map(([r, y]) => new Vec2(r * wide, y * high)), 10);
  // (a torch's fire is several tongues, each its own height, not one drop)
  const licks = (): Geometry => mergeGeometries([tongue(0.085, 0.4), ...[0.3, 2.4, 4.5].map((a, k) =>
    tongue(0.042, 0.2 + 0.045 * (k * 2 % 5)).rotateX(0.3).translate(0, 0.02 * (k % 3), 0.04).rotateY(a))]);
  const outer = new Mesh(once('flame', licks), M.flame), heart = new Mesh(once('heart', () => tongue(0.05, 0.22)), M.halo);
  node.add(outer, heart);
  node.scale.setScalar(size);
  node.name = 'memory flame';
  node.userData.size = size;
  return node;
}

/** A tool, its handle along +y through the origin, where it's held. Its flame, if it burns. */
export function toolOf(kind: Tool): { node: Node; flame: Node | null } {
  const M = propMats(), node = new Node();
  const add = (name: string, make: () => Geometry, m: Material): Mesh => {
    const mesh = new Mesh(once(`${kind} ${name}`, make), m);
    mesh.castShadow = true;
    node.add(mesh);
    return mesh;
  };
  const shaft = (from: number, to: number, r: number): void => {
    add('shaft', () => shapes.cylinder(r * 0.9, r, to - from, 9).translate(0, (from + to) / 2, 0), M.wood);
  };
  let flame: Node | null = null;
  if (kind === 'torch') {
    shaft(-0.16, 0.5, 0.019);
    add('head', () => shapes.lathe([[0.02, 0.33], [0.04, 0.36], [0.036, 0.385], [0.047, 0.4], [0.042, 0.43], [0.053, 0.45], [0.047, 0.48], [0.052, 0.5], [0.034, 0.53], [0, 0.545]]
      .map(([r, y]) => new Vec2(r, y)), 10), M.dark);
    flame = flameOf(1);
    flame.position.y = 0.5;
  } else if (kind === 'fork') {
    shaft(-0.62, 0.92, 0.017);
    add('tines', () => {
      const bar = shapes.cylinder(0.008, 0.008, 0.2, 6).rotateZ(Math.PI / 2).translate(0, 0.94, 0);
      return bar;
    }, M.dark);
    for (const x of [-0.095, 0, 0.095]) add(`tine ${x}`, () => shapes.cylinder(0.002, 0.007, 0.3, 6).translate(x, 1.09, 0), M.steel);
  } else if (kind === 'hammer') {
    shaft(-0.2, 0.5, 0.018);
    add('head', () => shapes.roundedBox(0.105, 0.095, 0.24, 1, 0.016).translate(0, 0.5, 0), M.dark);
  } else if (kind === 'axe') {
    shaft(-0.22, 0.56, 0.017);
    add('head', () => shapes.extrude(new shapes.Outline([[-0.03, -0.045], [0.05, -0.04], [0.19, -0.11], [0.2, 0], [0.18, 0.12], [0.05, 0.045], [-0.03, 0.045]]
      .map(([x, y]) => new Vec2(x, y))), { depth: 0.022, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 }).rotateY(-Math.PI / 2).translate(0.011, 0.5, 0), M.steel);
  } else if (kind === 'sword') {
    shaft(-0.09, 0.09, 0.016);
    add('blade', () => shapes.lathe([[0.03, 0.1], [0.028, 0.7], [0.017, 0.84], [0, 0.93]].map(([r, y]) => new Vec2(r, y)), 4).scale(1, 1, 0.22), M.steel);
    add('guard', () => shapes.roundedBox(0.22, 0.026, 0.034, 1, 0.008).translate(0, 0.095, 0), M.dark);
    add('pommel', () => shapes.sphere(0.026, 8, 6).translate(0, -0.105, 0), M.dark);
  } else if (kind === 'pan') {
    shaft(-0.09, 0.24, 0.014);
    add('pan', () => shapes.lathe([[0, -0.02], [0.13, -0.02], [0.16, 0.022], [0.166, 0.022], [0.137, -0.032], [0, -0.032]].map(([r, y]) => new Vec2(r, y)), 24)
      .rotateX(Math.PI / 2).translate(0, 0.4, 0), M.dark);
  } else {
    // (a lantern hangs from its ring whichever way the hand turns: `Actor` keeps it upright)
    const cage = new Node();
    cage.name = 'hung';
    node.add(cage);
    const hang = (name: string, make: () => Geometry, m: Material): void => { cage.add(new Mesh(once(`lantern ${name}`, make), m)); };
    hang('ring', () => shapes.torus(0.045, 0.006, 6, 16).translate(0, -0.04, 0), M.dark);
    hang('cap', () => shapes.cone(0.095, 0.08, 4).rotateY(Math.PI / 4).translate(0, -0.115, 0), M.dark);
    hang('foot', () => shapes.box(0.13, 0.022, 0.13).translate(0, -0.35, 0), M.dark);
    for (const [k, [x, z]] of [[-1, -1], [1, -1], [1, 1], [-1, 1]].entries()) hang(`post ${k}`, () => shapes.box(0.012, 0.2, 0.012).translate(x * 0.055, -0.25, z * 0.055), M.dark);
    flame = flameOf(0.42);
    flame.position.y = -0.34;
    cage.add(flame);
    return { node, flame };
  }
  if (flame) node.add(flame);
  return { node, flame };
}

const HANDLE = 0.017;
const _v = new Vec3(), _w = new Vec3(), _q = new Quat(), _p = new Quat(), Y = new Vec3(0, 1, 0);

/** One of them on the stage. */
export class Actor {
  readonly root: Node;
  readonly flame: Node | null = null;
  private readonly grip: Node | null = null;
  private readonly hung: Node | null = null;
  private readonly horn: Node | null = null;
  private readonly hands = { L: new Vec3(), R: new Vec3() };
  private settle = true;

  /** `tool` in his right hand; `horn`: he carries the horn (finely made: he's seen close) */
  constructor(readonly body: Body, tool: Tool | null, horn = false, private readonly n = 0) {
    this.root = body.root;
    // (all of him: a head's still parts were merged into the room where he was built, a face in the gate's boards)
    keepApart(this.root);
    this.root.userData[IN_CROWD] = true;
    if (tool) {
      const { node, flame } = toolOf(tool);
      this.flame = flame;
      this.grip = new Node();
      this.grip.add(node);
      this.hung = node.getObjectByName('hung') ?? null;
      // (a tool is of its own size, whatever his)
      node.scale.setScalar(1 / this.root.scale.x);
      body.j.handR.add(this.grip);
      // (else the room's merge takes it for something standing where it was built, and draws it there)
      keepApart(this.grip);
    }
    if (horn) {
      this.horn = buildHorn(true, false);
      this.horn.scale.setScalar(1 / this.root.scale.x);
      this.root.add(this.horn);
      keepApart(this.horn);
    }
  }

  /** Put somewhere at a cut: the next frame shows him settled there. */
  cut(): void { this.settle = true; }

  hide(): void { this.root.visible = false; }

  /** Posed for a frame of `dt` at the film's time `t`. */
  act(a: Act, dt: number, t: number): void {
    const { body, root } = this, { j } = body;
    root.visible = true;
    root.position.set(a.x, a.up ?? 0, a.z);
    root.rotation.y = a.facing;
    const runs = a.stride !== undefined, pace = a.pace ?? 1;
    const swing = runs ? Math.sin(a.stride!) * 0.13 * pace : 0;
    const wrist = (side: 'L' | 'R', at: Act['left'], sign: number): Vec3 => {
      const [ahead, left, up] = at ?? [runs ? 0.2 : 0.09, sign * 0.27, runs ? 1.02 : 0.86];
      return this.hands[side].set(left, up - (a.sink ?? 0), ahead + (at ? swing * 0.35 : swing) * -sign);
    };
    if (this.horn) this.horn.visible = a.horn !== undefined;
    if (this.horn && a.horn !== undefined) this.carryHorn(a.horn);
    const doing: Doing = {
      speed: 0, goal: null, sink: a.sink ?? 0, lean: a.lean ?? 0, turn: (a.turn ?? 0) + swing * 0.5, nod: a.nod ?? 0, look: a.look ?? null,
      left: a.horn === undefined ? wrist('L', a.left, 1) : this.hands.L, right: a.horn === undefined ? wrist('R', a.right, -1) : this.hands.R,
      gripped: true,
    };
    // (a cut: his springs run out at once, so he's found in the pose, not coming to it)
    if (this.settle) body.pose(4, t + this.n, doing, false);
    body.pose(this.settle ? 0.001 : dt, t + this.n, doing, false);
    this.settle = false;
    if (runs) this.legs(a.stride!, pace);
    else if (a.sink) {
      // (down on one knee: the left foot before him, the right behind)
      j.thighL.rotation.x = -1.5 * clamp(a.sink / 0.42, 0, 1); j.kneeL.rotation.x = 1.6 * clamp(a.sink / 0.42, 0, 1);
      j.kneeR.rotation.x = 1.7 * clamp(a.sink / 0.42, 0, 1); j.thighR.rotation.x = 0.1;
    }
    if (!a.up) groundFeet(j, FOOT_H);
    updateJoints(root);
    this.closeHands(a);
    if (this.horn && a.horn !== undefined) this.carryHorn(a.horn);
  }

  /** A run's legs: each thigh swung through, its knee folded as it comes forward. */
  private legs(stride: number, pace: number): void {
    const { j } = this.body;
    for (const [thigh, knee, ankle, ph] of [[j.thighL, j.kneeL, j.ankleL, stride], [j.thighR, j.kneeR, j.ankleR, stride + Math.PI]] as const) {
      const s = Math.sin(ph), c = Math.cos(ph);
      thigh.rotation.x = pace * (-0.72 * s - 0.2);
      knee.rotation.x = pace * (0.28 + 0.95 * Math.max(0, c) ** 1.2 + 0.12 * Math.max(0, s));
      ankle.rotation.x = pace * (0.25 * Math.max(0, -s) - 0.1);
    }
    j.body.position.y += pace * (0.045 * Math.abs(Math.cos(stride)) - 0.05);
  }

  private closeHands(a: Act): void {
    const { hands: { L, R } } = this.body;
    if (a.horn !== undefined && this.horn) {
      _v.set(1, 0, 0).transformDirection(this.horn.matrixWorld);
      _w.set(Math.cos(1.05), Math.sin(1.05), 0).transformDirection(this.horn.matrixWorld);
      hold(R, _v, 0.02);
      hold(L, _w, 0.038);
      return;
    }
    poseHand(L, 0.55, 0.05);
    if (!this.grip) { poseHand(R, 0.55, 0.05); return; }
    const [ahead, left, up] = a.aim ?? [0.12, 0, 1];
    _v.set(left, up, ahead).normalize().applyQuaternion(this.root.getWorldQuaternion(_q));
    hold(R, _v, HANDLE);
    this.grip.quaternion.setFromUnitVectors(Y, _w.copy(_v).applyQuaternion(this.body.j.handR.getWorldQuaternion(_p).invert()));
    seatHeld(R, this.grip, HANDLE);
    if (this.hung) {
      this.grip.updateWorldMatrix(true, false);
      this.hung.quaternion.copy(this.grip.getWorldQuaternion(_p).invert()).multiply(_q);
    }
  }

  /** The horn low before him (0) or its mouth at his own (1), and his hands put to it. */
  private carryHorn(k: number): void {
    const { root, horn } = this, { j } = this.body, size = 1 / root.scale.x;
    if (!horn) return;
    const mouth = root.worldToLocal(j.head.localToWorld(_v.set(0, 0.047, 0.118)));
    horn.position.set(lerp(-0.13, mouth.x, k), lerp(0.98, mouth.y, k), lerp(0.3, mouth.z, k));
    // (its own +x is the way it's blown: across him as it's held, ahead of him and raised as it's sounded)
    horn.rotation.set(0, lerp(-0.25, -Math.PI / 2, k), lerp(-0.12, 0.2, k), 'YXZ');
    horn.updateMatrix();
    for (const [side, u] of [['R', 0.2], ['L', 0.6]] as const) {
      const at = this.hands[side];
      onHorn(u, 0, 0.055, at).applyMatrix4(horn.matrix);
      if (size > 1.2) at.y -= 0.01;
    }
  }
}

/** Every flame's flicker: its height and lean, each its own, never faster than a fire's. */
export function flicker(flames: readonly (Node | null)[], t: number): void {
  flames.forEach((flame, n) => {
    if (!flame) return;
    const size = flame.userData.size as number;
    const a = Math.sin(t * 6.1 + n * 2.7), b = Math.sin(t * 9.7 + n * 1.3);
    flame.scale.set(size * (1 + 0.06 * b), size * (1 + 0.13 * a + 0.07 * b), size * (1 - 0.05 * a));
    flame.rotation.z = 0.09 * Math.sin(t * 3.7 + n);
  });
}
