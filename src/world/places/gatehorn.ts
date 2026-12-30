// The gate over the crypt's way: two posts by the palisade's ends, a beam pegged across them with its braces, and the
// Homeward Horn hung from it in iron straps, its cord down the post, once Odo has brought it (`gateHornShown`, set by
// his quest: each player's own village has it as that player's heroes have earned it).
import { Mesh, Node, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { atGate, GATE_HORN, gateFacing } from '../../data/places/gatehorn';
import { buildHorn } from '../memory/horn';
import type { PlaceKit } from '../placeKit';

let hung: Node | null = null, up = false;
/** The horn over the gate, or not yet. */
export function gateHornShown(on: boolean): void {
  up = on;
  if (hung) hung.visible = on;
}
/** The horn as it hangs (the quest's last shot looks at it), none before the village is built. */
export const gateHornNode = (): Node | null => hung;

export function build({ scene, M, obstacles }: PlaceKit): void {
  const g = new Node(), { half, high, in: inward, size } = GATE_HORN;
  g.name = 'homeward gate';
  const [x, , z] = atGate(0, 0, inward);
  g.position.set(x, 0, z);
  g.rotation.y = gateFacing();
  scene.add(g);
  const add = (into: Node, geo: ReturnType<typeof shapes.box>, m: Material, px: number, py: number, pz: number, turn = 0): Mesh => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(px, py, pz);
    mesh.rotation.z = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  const post = shapes.cylinder(0.15, 0.18, high + 0.35, 14);
  for (const side of [-1, 1]) {
    add(g, post, M.freeTimber, side * half, (high + 0.35) / 2, 0);
    add(g, shapes.roundedBox(0.13, 1.5, 0.12, 1, 0.015), M.freeTimber, side * (half - 0.53), high - 0.55, 0, side * -0.8);
    const [ox, , oz] = atGate(side * half, 0, inward);
    obstacles.push({ x: ox, z: oz, r: 0.24, h: high });
  }
  add(g, shapes.roundedBox(half * 2 + 0.9, 0.24, 0.22, 2, 0.02), M.freeTimber, 0, high, 0);
  add(g, shapes.roundedBox(half * 2 + 1.3, 0.06, 0.5, 1, 0.012), M.freePlanks, 0, high + 0.16, 0);
  // --- the horn, its bell toward the dark they come home from ---
  hung = new Node();
  hung.name = 'gate horn';
  hung.visible = up;
  g.add(hung);
  const horn = buildHorn(false, false);
  horn.scale.setScalar(size);
  horn.position.set(-0.55, high - 0.66, 0);
  hung.add(horn);
  for (const at of [-0.3, 0.32]) {
    add(hung, shapes.roundedBox(0.045, 0.52, 0.02, 1, 0.006), M.iron, at, high - 0.34, 0.125);
    add(hung, shapes.roundedBox(0.045, 0.52, 0.02, 1, 0.006), M.iron, at, high - 0.34, -0.125);
    add(hung, shapes.roundedBox(0.045, 0.025, 0.27, 1, 0.006), M.iron, at, high - 0.61, 0);
  }
  // (the cord: along under the beam to a ring, and down the post)
  add(hung, shapes.cylinder(0.011, 0.011, half - 0.62, 6), M.freePlanks, (half + 0.42) / 2 - 0.02, high - 0.3, 0.13, Math.PI / 2 - 0.05);
  add(hung, shapes.cylinder(0.011, 0.011, high - 1.55, 6), M.freePlanks, half - 0.24, (high + 1.1) / 2, 0.13);
  add(hung, shapes.sphere(0.04, 10, 8), M.freeTimber, half - 0.24, 1.32, 0.13);
}
