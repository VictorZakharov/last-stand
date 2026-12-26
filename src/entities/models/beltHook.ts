// A leather hook on a hero's belt, at his hip: a tab sewn to the belt and an open ring below it, where a short weapon
// hangs while his hands are busy (sat on a stool: `docs/agents/sitting.md`; the warrior's off-hand weapon as he drinks).
// The ring is open on its outer side, and what hangs in it is laid in from there: a sword's blade is a metre long, and no
// arm draws a metre out of a closed ring.
import { Mat4, Mesh, Node, Quat, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { merge, strap } from './armor';

/** How a weapon hangs: a blade, or a haft's head, down from where he grips it, or a wand down from its grip. */
export type HungAs = 'blade' | 'wand';

export interface BeltHook {
  /** the tab and the ring, shown while he has something to hang there */
  readonly node: Node;
  /** the ring's own joint: its +y the way what hangs there points, turned with it as it swings (`turnHook`) */
  readonly ring: Node;
}

/** how thick the ring's leather is, and how much of it is open (m, rad) */
const THICK = 0.007;
const OPEN = 1.9;
/** each ring: how far round it is, how much longer than wide, and the way what hangs in it points at his left hip */
const RINGS: Record<HungAs, { r: number; long: number; points: Vec3 }> = {
  blade: { r: 0.034, long: 1.5, points: new Vec3(0.16, -0.72, -0.68).normalize() },
  wand: { r: 0.033, long: 1, points: new Vec3(0.3, -0.25, -0.92).normalize() },
};

const _outward = new Vec3(), _across = new Vec3(), _way = new Vec3(), _basis = new Mat4(), _turned = new Quat();

/** `ring` turned so what lies in it points along `way` (its parent's frame), its open side outward still. */
function turnRing(ring: Node, way: Vec3, out: 1 | -1): void {
  _outward.set(out, 0, 0).addScaledVector(way, -out * way.x).normalize();
  _across.crossVectors(way, _outward);
  ring.quaternion.setFromRotationMatrix(_basis.makeBasis(_across, way, _outward));
}

/** how near a weapon's place in the ring is as the ring begins to turn to it (m) */
const TURNS = 0.1;

/** `ring` at rest, or turned to how what's in it lies, its grip at `grip` and turned `turn` (world), `at` of it in the
 *  ring (m up it): what hangs there tips up behind him as he sits down. */
export function turnHook(ring: Node, hung?: { grip: Vec3; turn: Quat; at: number }): void {
  ring.quaternion.copy(ring.userData.rests as Quat);
  if (hung) {
    _way.set(0, 1, 0).applyQuaternion(hung.turn);
    const off = _across.copy(_way).multiplyScalar(hung.at).add(hung.grip).distanceTo(ring.getWorldPosition(_outward));
    const near = smooth(clamp(1 - off / TURNS, 0, 1));
    _way.applyQuaternion(ring.parent!.getWorldQuaternion(_turned).invert());
    turnRing(ring, _way, ring.parent!.position.x < 0 ? -1 : 1);
    ring.quaternion.slerpQuaternions(ring.userData.rests as Quat, _turned.copy(ring.quaternion), near);
  }
  ring.updateMatrixWorld(true);
}

/** A ring `r` round, open on its +z side, its cut ends rounded. */
function ringOf(r: number): ReturnType<typeof merge> {
  const from = Math.PI / 2 + OPEN / 2;
  const arc = Math.PI * 2 - OPEN;
  const ends = [from, from + arc].map((angle) => (
    shapes.sphere(THICK * 1.25, 8, 6).translate(Math.cos(angle) * r, Math.sin(angle) * r, 0)
  ));
  return merge([shapes.torus(r, THICK, 6, 14, arc).rotateZ(from), ...ends]).rotateX(Math.PI / 2);
}

/** A strap from the belt, `from` in and up from the ring (m), down to it on the side `out` is. */
const strapFrom = ([inward, up]: readonly [number, number], out: 1 | -1): ReturnType<typeof strap> => strap(
  [[inward, up], [inward - 0.004, up * 0.55], [0.036, 0.012], [0.03, -0.012]].map(([x, y]) => new Vec3(-x * out, y, 0)),
  0.03, 0.005, false, (_, outward) => outward.set(out, 0, 0),
);

/** A hook `name` on the belt for what hangs `as` that, at `at` in the frame of `hips`, on the side its x is: right
 *  under his belt, or on a strap where the belt is `from` in and up from there. */
export function beltHook(
  hips: Node, name: string, as: HungAs, at: readonly [number, number, number], leather: Material, dark: Material,
  from?: readonly [number, number],
): BeltHook {
  const node = new Node();
  node.name = name;
  node.position.set(...at);
  const out = at[0] < 0 ? -1 : 1;
  const { r, long, points } = RINGS[as];
  const tab = new Mesh(from ? strapFrom(from, out) : shapes.box(0.014, 0.07, 0.034), leather);
  if (!from) tab.position.set(-0.026 * out, 0.022, 0);
  const ring = new Node();
  ring.name = `${name}-ring`;
  const loop = new Mesh(ringOf(r), dark);
  loop.scale.x = long;
  ring.add(loop);
  turnRing(ring, _way.copy(points).setX(points.x * out), out);
  ring.userData.rests = ring.quaternion.clone();
  node.add(tab, ring);
  for (const mesh of [tab, loop]) mesh.castShadow = false;
  node.visible = false;
  hips.add(node);
  return { node, ring };
}
