// Follow the ends of each link and the skinned fittings. A rope of the
// right total length can still part at either fist or miss its ring.
import { Line3, Vec3, type Mesh, type Node } from '../../src/engine/api/index.ts';
import { jointAt, type Donkey } from '../../src/entities/models/donkey';
import { CART_TUGS as TUGS } from '../../src/world/castle/freightStrap';
import type { HandJoints } from '../../src/entities/models/hands';
import type { Body } from '../../src/world/castle/folk';
import { CART } from '../../src/world/castle/freightCart';
import { leadClearance } from './freightLead';

const mm = (n: number) => (1000 * n).toFixed(2);
const V = () => new Vec3();

// The nearest surface point to the fitting at bind, read back after skinning.
function surface(donkey: Donkey, name: string, at: Vec3) {
  const skin = donkey.root.getObjectByName('donkey ' + name) as Mesh;
  const p = skin.geometry.attributes.position, v = V();
  let best = Infinity, vertex = -1;
  for (let k = 0; k < p.count; k++) {
    const gap = v.fromBufferAttribute(p, k).distanceTo(at);
    if (gap < best) {
      best = gap;
      vertex = k;
    }
  }
  if (vertex < 0) throw Error('Missing ' + name);
  return () => skin.localToWorld(skin.getVertexPosition(vertex, v));
}

// Test the pads along each finger against the cylinder in the fist.
// The thumb lies over those fingers. It need not touch the cylinder.
function pads(hand: HandJoints, grip: Node, radius: number) {
  const at = V(), scale = V();
  return () => {
    let worst = 0;
    for (const finger of hand.f) {
      let nearest = Infinity;
      for (let k = 1; k < finger.j.length; k++) {
        const bone = finger.j[k];
        grip.worldToLocal(bone.getWorldPosition(at));
        const over = Math.max(0, Math.abs(at.y) - 0.5) * grip.scale.y;
        const pad = finger.r * scale.setFromMatrixScale(bone.matrixWorld).x;
        nearest = Math.min(nearest, Math.abs(Math.hypot(at.x, at.z, over) - radius - pad));
      }
      worst = Math.max(worst, nearest);
    }
    return worst;
  };
}

// The tuft can sweep under the board. Measure its surface in the cart's
// frame against the board and crossbar, side rails and curved shaft butts.
function brushClearance(donkey: Donkey, bed: Node) {
  const tuft = [0.21, 0.34, 0.46, 0.54, 0.61, 0.7, 0.76].flatMap(y =>
    [-0.05, 0, 0.05].map(x => surface(donkey, 'hair', new Vec3(x, y, -0.78))));
  const lines = [-1, 1].flatMap(s => {
    const a = new Vec3(s * 0.43, 0.553, -0.96), b = new Vec3(s * 0.408, 0.606, -0.68);
    const c = new Vec3(s * CART.hinge, 0.655, -0.36);
    return [new Line3(a, b), new Line3(b, c)];
  });
  const point = V();
  return () => {
    let gap = Infinity;
    for (const read of tuft) {
      const v = bed.worldToLocal(read());
      const width = Math.max(0, Math.abs(v.x) - 0.47);
      const height = Math.max(0, CART.floor - 0.085 - v.y, v.y - CART.floor - 0.26);
      gap = Math.min(gap, Math.hypot(width, height, Math.max(0, v.z - CART.front - 0.032)));
      for (const line of lines) gap = Math.min(gap, v.distanceTo(line.closestPointToPoint(v, true, point)) - 0.025);
    }
    return gap;
  };
}

/** Read both ends and the grips throughout the run, including the reverse and each inspection. */
export function harness(root: Node, bed: Node, donkey: Donkey, driver: Body) {
  const pieces = (name: string) => root.children.filter(p => p.name === name);
  const named = (name: string) => root.getObjectByName(name)!;
  const upper = pieces('keeper to ring'), lower = pieces('keeper to tug'), rope = pieces('halter lead');
  const roll = named('rolled keeper'), grip = named('drover grip'), end = named('lead end');
  const stopper = named('lead stopper'), knot = named('halter knot');
  const left = pads(driver.hands.L, grip, 0.011), right = pads(driver.hands.R, roll, 0.013);
  const saddle = surface(donkey, 'steel', donkey.hook.clone().add(new Vec3(...jointAt('body'))));
  const nose = surface(donkey, 'steel', donkey.lead.clone().add(new Vec3(...jointAt('head'))));
  const tug = [-1, 1].map(s => surface(donkey, 'leather', new Vec3(TUGS.x, TUGS.y + 0.034, TUGS.z + 0.021 * s)));
  const tips = [-1, 1].map(s => surface(donkey, 'horn', new Vec3(0.15 * s, 1.56, 0.65)));
  const clearance = brushClearance(donkey, bed);
  const lead = leadClearance(donkey, driver, rope, end, grip);
  let parted = 0, detached = 0, lift = 0, padsOff = 0, ear = Infinity, brush = Infinity;
  let brushAt = 0;
  const a = V(), b = V(), v = V();
  const tip = (p: Node, side: number, out: Vec3, overlap = 0.002) =>
    p.localToWorld(out.set(0, side * (0.5 - overlap / (2 * p.scale.y)), 0));
  function chain(from: Vec3, parts: Node[], overlap: number) {
    let length = 0;
    v.copy(from);
    for (const p of parts) {
      parted = Math.max(parted, v.distanceTo(tip(p, -1, a, overlap)));
      tip(p, 1, v, overlap);
      length += p.scale.y - overlap;
    }
    return length;
  }
  const strap = (parts: Node[], side: number) => {
    let longest = 0, shortest = Infinity;
    return (pin: Vec3) => {
      const length = chain(tip(roll, side, a), parts, 0.005);
      detached = Math.max(detached, pin.distanceTo(v));
      longest = Math.max(length, longest);
      shortest = Math.min(length, shortest);
      lift = Math.max(lift, longest - shortest);
    };
  };
  const top = strap(upper, -1), bottom = strap(lower, 1);
  const free = [end];
  return {
    step(t: number) {
      lead.step(t);
      top(saddle());
      bottom(tug[0]().lerp(tug[1](), 0.5));
      detached = Math.max(detached, nose().distanceTo(knot.getWorldPosition(b)));
      chain(b, rope, 0.002);
      parted = Math.max(parted, v.distanceTo(tip(grip, 1, a)));
      chain(tip(grip, -1, a), free, 0.002);
      parted = Math.max(parted, v.distanceTo(stopper.getWorldPosition(b)));
      const phase = t - (t < 200 ? 64 : 319);
      padsOff = Math.max(padsOff, left(), phase >= 1.26 && phase <= 3.54 ? right() : 0);
      const gap = clearance();
      if (gap < brush) {
        brush = gap;
        brushAt = t;
      }
      for (const point of tips) {
        const at = point();
        ear = Math.min(ear, at.distanceTo(grip.getWorldPosition(a)), at.distanceTo(roll.getWorldPosition(b)));
        for (const p of rope) ear = Math.min(ear, at.distanceTo(p.getWorldPosition(a)));
      }
    },
    report(measured: string[], faults: string[]) {
      lead.report(measured, faults);
      measured.push(`Keeper stretch ${mm(lift)} mm, joins ${mm(parted)}, pins ${mm(detached)}, pads ${mm(padsOff)}`);
      measured.push(`Ear to lead centres ${mm(ear)} mm, tail to cart ${mm(brush)} mm at ${brushAt.toFixed(2)}`);
      if (!(upper.length === 4 && lower.length === 4 && rope.length === 8
        && lift < 0.001 && parted < 0.001 && detached < 0.009)) faults.push('Harness separated or stretched');
      if (!(padsOff < 0.005 && ear > 0.1 && brush > 0.015)) faults.push('Harness clearance or grip');
    },
  };
}
