// A village windlass. A bucket hauled against the sill tips into an open
// oak channel. Its far end empties into the vessel the villager brought.
import { type Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { WELL } from '../data/village';
import { rod } from './cartKit';
import { Blocks, type HouseMats } from './houseKit';
import { mergeChildren } from './stillMerge';
import { cask } from './yardKit';
import { FLOW, knotAt, liftAt, LIP, PULL, tipAt } from './wellDraw';

const OAK = 0x845936, END = 0x523519, ROPE = 0xb49962, IRON = 0x3d3834;
const X = LIP.x - WELL.x, OUT = LIP.z - WELL.z, IN = 0.37, SILL = 0.953;
const TOP = 1.595, SHEAVE = 1.65, R = 0.15;
const rigging = new WeakMap<Node, (t: number) => void>();

export function drawWater(scene: Node, at: number): void { rigging.get(scene)?.(at); }

export function windlass(scene: Node, fixed: Blocks, moving: Blocks, H: HouseMats): void {
  const beam = (a: Vec3, b: Vec3, r: number, tone: number) => rod(fixed, H, a, b, r, tone);
  // A hollowed half-log on two saddles, braced on the coping. Both sides
  // run downhill. The very end is open and clear of the vessel's bail.
  const run = OUT - IN, drop = SILL - LIP.y, slope = Math.atan2(drop, run);
  const chute = fixed.at(X, SILL, IN);
  chute.g.rotation.x = slope;
  const long = Math.hypot(drop, run);
  chute.box(0.153, 0.037, long, 0, -0.037, long / 2, H.oak, OAK);
  for (const s of [-1, 1]) {
    chute.box(0.025, 0.077, long, s * 0.064, -0.03, long / 2, H.oak, END);
    for (const z of [0.57, 0.795]) {
      const h = SILL - (z - IN) * drop / run - 0.739;
      fixed.box(0.048, h, 0.074, X + s * 0.09, 0.735, z, H.oak, END);
    }
  }
  for (const z of [0.57, 0.795]) fixed.box(0.195, 0.047, 0.081, X, SILL - (z - IN) * drop / run - 0.081, z, H.oak, OAK);
  // A pulley carried out from the crossbeam on a braced arm.
  fixed.box(1.57, 0.108, 0.115, 0, 1.83, 0, H.oak, END);
  fixed.box(0.094, 0.116, 1.64, PULL.x, 1.793, 0.75, H.oak, OAK);
  beam(new Vec3(0.755, 1.39, 0), new Vec3(PULL.x, 1.83, 0.99), 0.037, OAK);
  for (const s of [-1, 1]) {
    fixed.box(0.024, 0.237, 0.09, PULL.x + s * 0.052, 1.602, PULL.z - 0.074, H.dressed, IRON);
    beam(new Vec3(PULL.x + s * 0.045, SHEAVE, PULL.z - 0.074),
      new Vec3(PULL.x + s * 0.078, SHEAVE, PULL.z - 0.074), 0.02, IRON);
  }
  fixed.mesh(shapes.cylinder(0.078, 0.078, 0.07, 14).rotateZ(Math.PI / 2), H.dressed, OAK)
    .position.set(PULL.x, SHEAVE, PULL.z - 0.074);
  beam(new Vec3(PULL.x, TOP + 0.09, 0), new Vec3(PULL.x, SHEAVE + 0.074, PULL.z - 0.074), 0.011, ROPE);
  for (const x of [X, PULL.x]) for (let i = -2; i <= 2; i++) {
    fixed.mesh(shapes.torus(0.091, 0.011, 6, 14).rotateY(Math.PI / 2), H.dressed, ROPE)
      .position.set(x + i * 0.022, TOP, 0);
  }

  // The load rope pulls on the back of the bucket. Once the leading
  // edge seats on the sill the same pull rotates it about that edge.
  const crank = moving.at(-0.98, TOP, 0);
  const handle = new Vec3(0, -0.28, 0.1);
  rod(crank, H, new Vec3(), handle, 0.018, IRON);
  rod(crank, H, handle, new Vec3(-0.18, -0.28, 0.1), 0.022, END);
  mergeChildren(crank.g);
  const hinge = moving.at(X, 0, IN - 0.008);
  hinge.g.name = 'well draw bucket';
  const rim = R * 0.82, vessel = hinge.at(0, -0.31, -rim);
  cask(vessel, H, R, 0.31, 1696, { inside: 0.285 });
  vessel.mesh(shapes.circle(rim, 16).rotateX(-Math.PI / 2), H.dressed, END).position.y = 0.02;
  const pin = new Vec3(0, -0.085, -rim - R);
  rod(vessel, H, new Vec3(-0.075, 0.225, -R), new Vec3(0.075, 0.225, -R), 0.019, IRON);
  mergeChildren(vessel.g);
  // The water stays level in the tilted bucket. Its footprint shortens
  // once the lower end of the water surface reaches the bucket floor.
  const water = moving.mesh(shapes.circle(1, 18).rotateX(-Math.PI / 2), H.metal, 0x649397);
  water.castShadow = false;
  const tether = moving.mesh(shapes.cylinder(0.012, 0.012, 1, 8), H.dressed, ROPE);
  const line = moving.mesh(shapes.cylinder(0.014, 0.014, 1, 8), H.dressed, ROPE);
  const knot = moving.at(PULL.x, 0, PULL.z);
  knot.g.name = 'well pull';
  knot.mesh(shapes.sphere(0.035, 10, 6), H.dressed, ROPE).position.y = -0.069;
  knot.mesh(shapes.cylinder(0.021, 0.015, 0.087, 8), H.dressed, ROPE).position.y = -0.12;
  mergeChildren(knot.g);
  const flow = moving.at(X, SILL + 0.008, IN);
  flow.g.name = 'well runnel water';
  flow.g.rotation.x = slope;
  const film = flow.box(0.084, 0.014, long, 0, -0.007, long / 2, H.metal, 0x9dcdd2);
  film.castShadow = false;
  const spill = moving.mesh(shapes.cylinder(0.027, 0.022, 0.115, 9), H.metal, 0xa1d7db);
  spill.castShadow = false;
  spill.position.set(X, SILL + 0.054, IN + 0.012);
  spill.rotation.x = -0.33;
  const end = new Vec3(), anchor = new Vec3(X, TOP, 0.092), up = new Vec3(0, 1, 0);
  let last = -1;
  const pose = (t: number) => {
    if (t === last) return;
    last = t;
    hinge.g.position.y = 0.245 + 0.817 * liftAt(t);
    hinge.g.rotation.x = tipAt(t) * (0.41 + 0.99 * Math.min(1, Math.max(0, (t - 1.82) / 4.16)));
    const tilt = hinge.g.rotation.x;
    const width = Math.min(0.098, 0.135 / Math.max(0.01, Math.tan(tilt)));
    const depth = width / Math.cos(tilt);
    water.visible = t > 0.68 && t < 6.09;
    water.position.set(X, hinge.g.position.y - 0.012, hinge.g.position.z - depth - 0.025);
    water.scale.set(Math.sqrt(width / 0.098) * 0.098, 1, depth);
    end.copy(pin).applyQuaternion(hinge.g.quaternion).add(hinge.g.position);
    tether.position.copy(end).add(anchor).multiplyScalar(0.5);
    tether.scale.y = end.distanceTo(anchor);
    tether.quaternion.setFromUnitVectors(up, end.sub(anchor).normalize());
    knot.g.position.y = knotAt(t);
    crank.g.rotation.x = (PULL.rest - knot.g.position.y) / 0.03;
    line.position.set(PULL.x, (SHEAVE + knot.g.position.y - 0.07) / 2, PULL.z);
    line.scale.y = SHEAVE - knot.g.position.y + 0.07;
    const front = Math.min(1, (t - FLOW.from + 0.19) / 0.19);
    const back = Math.max(0, (t - FLOW.to + 0.19) / 0.19);
    spill.visible = front > 0 && back === 0;
    film.visible = front > back;
    film.scale.z = Math.max(0.001, front - back);
    film.position.z = (front + back) * long / 2;
  };
  pose(0);
  rigging.set(scene, pose);
}
