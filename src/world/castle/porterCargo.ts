// Four loads on the provisioner's flatbed. Each grip is a real cylinder left out of
// the merge so the studio can read contact directly against the wood under the palm.
import { InstancedMesh, Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, TAU } from '../../util';
import { keepApart, mergeRoom } from '../rooms';
import { board, fine, framed, stud } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { boardedHead, coopered } from './stores';
import { bent, vessel } from './wares';

export type Load = 'basket' | 'barrel' | 'chest' | 'sack';
export const CASK_RADIUS = 0.16;
export const HANDLE_RADIUS = 0.016;
const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const sides = [-1, 1];

/** A pair of handholds, left followed by right as seen by the person taking them. */
export interface Grips { L: Node; R: Node }

export interface Freight {
  root: Node;
  handles: Grips[];
  seal?: (broken: boolean) => void;
  roll?: Node;
  seam?: Node;
}

/** A shallow crook in the wood lets the two forearms converge without bending
 * either wrist sideways. Both halves meet under a leather ferrule. */
function handle(root: Node, parts: Node, mats: CastleMats, span: number, sweep: number): Grips {
  function end(s: number): Node {
    const grip = fine(pole(root, V(0, 0, -sweep / 2), V(s * span, 0, sweep / 2),
      HANDLE_RADIUS, mats.beams, 12));
    grip.name = s > 0 ? 'left ash grip' : 'right ash grip';
    const ferrule = fine(add(parts, shapes.cylinder(0.02, 0.02, 0.022, 10), mats.leather,
      s * (span - 0.009), 0, sweep / 2));
    ferrule.quaternion.copy(grip.quaternion);
    return grip;
  }
  fine(add(parts, shapes.cylinder(0.019, 0.019, 0.023, 10).rotateZ(Math.PI / 2), mats.leather, 0, 0, -sweep / 2));
  return { L: end(1), R: end(-1) };
}

function chest(root: Node, parts: Node, mats: CastleMats): Grips[] {
  // Battened ends with the bars above the cart wheels. Their straps run to the
  // skids under the chest, carrying the weight of the boards and their contents.
  board(parts, 0.615, 0.303, 0.374, 0, 0.018, 0, mats.darkWood);
  for (let i = 0; i < 5; i++) {
    board(parts, 0.124, 0.022, 0.4, (i - 2) * 0.125, 0.316, 0, mats.planks, { ease: 0.002 });
  }
  for (const s of sides) {
    const face = framed(parts, 0, 0, s * 0.195, s < 0 ? Math.PI : 0);
    for (let i = 0; i < 3; i++) {
      board(face, 0.62, 0.098, 0.024, 0, 0.016 + i * 0.1, 0, mats.planks, { ease: 0.003 });
    }
    for (const e of sides) {
      board(face, 0.047, 0.328, 0.013, e * 0.246, 0.012, 0.018, mats.leather);
      for (const y of [0.039, 0.195, 0.304]) stud(face, e * 0.246, y, 0.024, 0.007, mats.iron);
    }
    board(parts, 0.047, 0.012, 0.433, s * 0.246, 0.336, 0, mats.leather);
    board(parts, 0.042, 0.03, 0.399, s * 0.245, 0, 0, mats.beams);
  }
  board(parts, 0.068, 0.114, 0.014, 0, 0.225, 0.211, mats.iron);
  stud(parts, 0, 0.257, 0.218, 0.014, mats.copper);
  return sides.map(s => {
    const yaw = -s * Math.PI / 2;
    const rail = framed(root, s * 0.404, 0.345, 0, yaw);
    const iron = framed(parts, s * 0.404, 0.345, 0, yaw);
    for (const end of sides) {
      const x = end * 0.185;
      board(iron, 0.037, 0.303, 0.038, x, -0.326, 0.092, mats.iron);
      bent(iron, [V(x, -0.07, 0.092), V(x, -0.036, 0.049), V(x, 0, 0.005)], 0.012, mats.iron);
    }
    return handle(rail, iron, mats, 0.198, 0.012);
  });
}

function basket(root: Node, parts: Node, mats: CastleMats) {
  // Willow stakes under a woven rim and four stoppered bottles bedded in straw.
  const side: [number, number][] = [[0, 0], [0.125, 0]];
  for (let i = 0; i < 9; i++) side.push([0.128 + i * 0.003 + (i % 2) * 0.004, 0.008 + i * 0.015]);
  side.push([0.145, 0.13], [0.118, 0.024], [0, 0.024]);
  const frame = framed(parts, 0, 0, 0);
  frame.scale.set(1.05, 1, 0.88);
  vessel(frame, side, 0, 0, 0, mats.straw, 20);
  fine(add(frame, shapes.torus(0.15, 0.009, 6, 20).rotateX(Math.PI / 2), mats.withy, 0, 0.131));
  for (let i = 0; i < 16; i++) {
    const stake = framed(frame, 0, 0, 0, i * TAU / 16);
    fine(pole(stake, V(0, 0.004, 0.126), V(0, 0.132, 0.154), 0.0046, mats.withy, 5));
  }
  drum(frame, 0.146, 0.122, 0.085, 0, 0.025, 0, mats.withy);
  // The damage travels with the jar, even on the approach. Only the clerk's
  // ledger changes at inspection. No new tag appears on an untouched vessel.
  const whole = framed(root, 0.053, 0.024, 0.05);
  const cracked = framed(root, 0.053, 0.024, 0.05);
  whole.name = 'wax seal';
  cracked.name = 'broken wax seal';
  cracked.visible = false;
  for (const x of sides) for (const z of sides) {
    const jar = framed(parts, x * 0.053, 0.024, z * 0.05);
    vessel(jar, [[0, 0], [0.036, 0], [0.048, 0.048], [0.047, 0.114], [0.042, 0.128],
      [0.019, 0.154], [0.02, 0.17], [0.026, 0.177], [0.018, 0.18], [0, 0.171]],
    0, 0, 0, x * z > 0 ? mats.glazed : mats.clay, 12);
    drum(jar, 0.016, 0.014, 0.02, 0, 0.17, 0, mats.timber, 8);
    const wax = x === 1 && z === 1 ? whole : jar;
    fine(add(wax, shapes.torus(0.021, 0.004, 5, 12).rotateX(Math.PI / 2), mats.madder, 0, 0.164));
    drum(wax, 0.02, 0.019, 0.008, 0, 0.189, 0, mats.red, 10);
    for (const s of sides) {
      bent(wax, [V(0, 0.193, s * 0.012), V(0, 0.182, s * 0.026), V(0, 0.164, s * 0.021)], 0.003, mats.red);
    }
  }
  fine(add(cracked, shapes.torus(0.021, 0.004, 5, 12, TAU * 0.71).rotateX(Math.PI / 2),
    mats.madder, 0, 0.164));
  bent(cracked, [V(0, 0.164, -0.021), V(0, 0.183, -0.026), V(0, 0.192, -0.008)], 0.003, mats.red);
  bent(cracked, [V(-0.02, 0.164, 0), V(-0.024, 0.154, 0.019), V(-0.023, 0.137, 0.03)], 0.003, mats.red);
  stud(cracked, -0.023, 0.138, 0.03, 0.009, mats.red);
  mergeRoom(whole);
  mergeRoom(cracked);
  for (const s of sides) for (const e of sides) {
    bent(parts, [V(s * 0.135, 0.114, e * 0.067), V(s * 0.157, 0.19, e * 0.06),
      V(s * 0.153, 0.338, 0.021)], 0.007, mats.withy);
  }
  return (broken: boolean) => {
    whole.visible = !broken;
    cracked.visible = broken;
  };
}

function sack(root: Node, parts: Node, mats: CastleMats): Node {
  const cloth = vessel(parts, [[0, 0], [0.092, 0], [0.12, 0.011], [0.132, 0.042],
    [0.139, 0.095], [0.132, 0.149], [0.113, 0.19], [0.079, 0.225],
    [0.029, 0.25], [0.026, 0.27], [0.056, 0.298], [0.04, 0.295], [0, 0.271]],
  0, 0, 0, mats.sack, 20);
  // The gather bunches up towards the tie, leaving a taut panel under the seam.
  const p = cloth.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(x, z);
    const ripple = 1 + Math.sin(6 * a + y * 4) * (0.018 + 0.21 * clamp((y - 0.175) / 0.12, 0, 1));
    p.setXYZ(i, x * ripple, y, z * ripple);
  }
  cloth.geometry.computeVertexNormals();
  for (const y of [0.254, 0.264]) {
    fine(add(parts, shapes.torus(0.029, 0.006, 6, 12).rotateX(Math.PI / 2), mats.straw, 0, y));
  }
  for (const s of sides) {
    // Carry the weight with a sling under the bag, clear of the tied mouth.
    for (const e of sides) {
      bent(parts, [V(0, 0.006, e * 0.055), V(s * 0.095, 0.008, e * 0.059),
        V(s * 0.127, 0.061, e * 0.06), V(s * 0.127, 0.148, e * 0.06),
        V(s * 0.129, 0.388, 0.019)], 0.006, mats.withy, 15);
    }
    bent(parts, [V(s * 0.006, 0.022, 0.126), V(s * 0.006, 0.1, 0.14),
      V(s * 0.006, 0.15, 0.133), V(s * 0.006, 0.19, 0.113), V(s * 0.005, 0.247, 0.034)],
    0.0025, mats.straw);
  }
  const seam = add(root, shapes.sphere(1, 8, 5).scale(0.013, 0.026, 0.005), mats.darkWood, 0, 0.115, 0.139);
  seam.rotation.x = -0.13;
  seam.name = 'split grain seam';
  seam.visible = false;
  return seam;
}

function cask(root: Node, parts: Node, mats: CastleMats): Node {
  // The head pins turn in a bail, so the barrel rolls without spinning the grip.
  const axle = framed(root, 0, CASK_RADIUS, 0);
  axle.name = 'rolling cask';
  const body = framed(axle, -0.132, 0, 0);
  body.rotation.z = -Math.PI / 2;
  coopered(body, mats, [[0.121, 0], [0.146, 0.051], [0.151, 0.08], [0.155, 0.132],
    [0.151, 0.184], [0.146, 0.213], [0.121, 0.264]], 0, 0, 0,
  { hoops: [0.017, 0.071, 0.193, 0.247], broad: 0.018, thick: 0.011, wood: mats.planks, iron: mats.iron });
  boardedHead(framed(body, 0, 0.257, 0), mats, 0.12);
  boardedHead(framed(body, 0, 0.007, 0), mats, 0.12);
  for (const s of sides) {
    const pin = framed(parts, s * 0.145, CASK_RADIUS, 0, s * Math.PI / 2);
    fine(add(pin, shapes.cylinder(0.016, 0.016, 0.054, 10).rotateX(Math.PI / 2), mats.iron, 0, 0, -0.009));
    fine(add(pin, shapes.torus(0.023, 0.01, 6, 12), mats.iron));
    bent(pin, [V(0, 0.023, 0), V(0, 0.157, 0), V(-s * 0.02, 0.27, 0)], 0.01, mats.iron);
  }
  mergeRoom(axle);
  return axle;
}

function tally(parts: Node, mats: CastleMats, load: Load): void {
  const [x, y, z] = { chest: [-0.125, 0.17, 0.21], sack: [-0.067, 0.112, 0.124],
    basket: [0, 0.083, 0.132], barrel: [0.146, 0.206, 0.012] }[load];
  const yaw = load === 'sack' ? -0.52 : load === 'barrel' ? Math.PI / 2 : 0;
  const tag = framed(parts, x, y, z, yaw);
  board(tag, 0.064, 0.078, 0.009, 0, -0.039, 0, mats.lime, { ease: 0.003 });
  stud(tag, 0, 0.028, 0.005, 0.004, mats.iron);
}

/** The bottom centre stays at the origin across handover, set-down and storage. */
export function freight(parent: Node, mats: CastleMats, load: Load): Freight {
  const root = framed(parent, 0, 0, 0);
  root.name = 'provision ' + load;
  const parts = framed(root, 0, 0, 0);
  let roll: Node | undefined, seam: Node | undefined;
  let seal: Freight['seal'];
  let handles: Grips[];
  if (load === 'chest') handles = chest(root, parts, mats);
  else {
    if (load === 'sack') seam = sack(root, parts, mats);
    if (load === 'barrel') roll = cask(root, parts, mats);
    if (load === 'basket') seal = basket(root, parts, mats);
    const [span, height] = { basket: [0.164, 0.338], sack: [0.141, 0.388], barrel: [0.156, 0.43] }[load];
    handles = [handle(framed(root, 0, height, 0), framed(parts, 0, height, 0), mats, span, 0.041)];
  }
  tally(parts, mats, load);
  mergeRoom(parts);
  keepApart(root);
  return { root, handles, roll, seam, seal };
}

/** A thin spill from the tear. The caller supplies the height of the catch bowl
 * in the same frame as the other kit. The seam is closed between deliveries. */
export class GrainSpill {
  private readonly grains: InstancedMesh;
  private readonly point = new Vec3();
  private readonly size = new Vec3();
  private readonly q = new Quat();
  private readonly m = new Mat4();

  constructor(sack: Node, mats: CastleMats) {
    const grains = this.grains = new InstancedMesh(shapes.sphere(1, 5, 3), mats.crumb, 28);
    grains.name = 'spilling grain';
    grains.frustumCulled = false;
    grains.visible = false;
    keepApart(grains);
    sack.add(grains);
  }

  show(t: number, amount: number, floor: number): void {
    const { grains, point, size, q, m } = this;
    grains.visible = amount > 0;
    if (!grains.visible) return;
    const drop = Math.max(0, 0.115 - floor - 0.003);
    const flight = Math.sqrt(drop / 4.905);
    for (let i = 0; i < grains.count; i++) {
      // Stagger release down the seam. Bury each grain as it settles
      // before reusing the instance, with no first frame of hovering grain.
      const elapsed = t - i * 0.2 / grains.count;
      const cycle = elapsed < 0 ? 0 : elapsed % 0.2;
      const age = Math.min(flight, cycle);
      const settle = elapsed < 0 ? 0 : clamp(1 - (cycle - flight) / 0.039, 0, 1);
      const r = amount * settle * (0.002 + (i % 5) * 0.00055);
      point.set(0.023 * Math.sin(i * 3.5) * (flight ? age / flight : 0), 0.115 - 4.905 * age * age,
        0.141 + (0.088 + 0.02 * Math.sin(7 * i)) * (flight ? age / flight : 0));
      size.set(r, r, r * 1.4);
      grains.setMatrixAt(i, m.compose(point, q, size));
    }
    grains.instanceMatrix.needsUpdate = true;
  }
}
