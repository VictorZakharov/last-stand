// The right end of a family's worktable. Coordinates face the wall with the worker.
// One set per room, including when the other family member takes a turn.
import { HOUSES } from '../data/houses';
import type { Home } from '../data/neighbours';
import { LitMaterial, Node, Vec3, mergeGeometries, type Geometry } from '../engine/api/index.ts';
import * as shape from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { taperTube } from '../entities/models/shapes';
import { PLANT_END, sinceWatering, type Errand } from './neighbourDay';

const top = 0.835, soil = top + 0.137;
const bloom = { apiary: 0xffb228, dyehouse: 0xe4464a, orchard: 0xffabd1, pottery: 0x9e8cff };
const ease = (a: number) => { const t = Math.max(0, Math.min(1, a)); return t * t * (3 - 2 * t); };
const ring = (r: number, w: number) => shape.torus(r, w, 6, 24).rotateX(Math.PI / 2);
const ball = (x: number, y: number, z: number) => shape.sphere(1, 9, 6).scale(x, y, z);
const finish = (color: number, metalness = 0) => new LitMaterial({ color, metalness, roughness: metalness ? 0.37 : 0.84 });
const stem = (h: number) => shape.cylinder(0.003, 0.004, h, 7).translate(0, h / 2, 0);

export function flowerpot(home: Home) {
  const root = new Node(), sign = home === 'apiary' || home === 'pottery' ? 1 : -1;
  root.name = 'workshop flowers';
  root.position.set(sign * (HOUSES[home].half[0] - 1.4), 0, sign * PLANT_END);
  root.rotation.y = sign * Math.PI / 2;
  const brass = finish(0xf8bd62, 0.58), enamel = finish(0x438e89, 0.31), clay = finish(0xb95333);
  const green = finish(0x61923b), leaf = finish(0x99bf56), petal = finish(bloom[home]);
  const pot = new Node();
  root.add(pot);
  pot.position.set(0.054, top, 0.587);
  part(shape.cylinder(0.114, 0.081, 0.13, 24), clay, pot, 0, 0.065);
  part(ring(0.112, 0.013), clay, pot, 0, 0.131);
  for (const y of [0.028, 0.101]) part(ring(0.081 + y * 0.26, 0.004), brass, pot, 0, y);
  part(shape.cylinder(0.105, 0.105, 0.009, 24), finish(0x693727), pot, 0, 0.132);
  const wet = part(ball(0.104, 0.003, 0.101), finish(0x382322), pot, 0, 0.137);
  const greens: Geometry[] = [], leaves: Geometry[] = [];
  function flower(parent: Node, x: number, y: number, z: number, size: number) {
    const petals = Array.from({ length: 8 }, (_, k) =>
      ball(0.012, 0.006, 0.021).rotateX(-0.24).translate(0, 0, 0.018).rotateY(k * Math.PI / 4));
    part(mergeGeometries(petals).scale(size, size, size).rotateX(-0.59), petal, parent, x, y, z);
    part(ball(0.012, 0.01, 0.012), brass, parent, x, y + 0.006, z - 0.006);
  }
  for (let i = 0; i < 7; i++) {
    const x = 0.085 * Math.sin(2.4 * i), z = 0.032 + 0.039 * Math.cos(i * 2.4);
    const h = 0.098 + 0.058 * (1 + Math.cos(1.7 * i));
    greens.push(stem(h).translate(x, 0.137, z));
    for (let j = 0; j < 5; j++) {
      (j % 2 ? greens : leaves).push(ball(0.019, 0.049, 0.006).translate(0, 0.042, 0)
        .rotateX(1.24 - j * 0.095).rotateY(j * 2.4 + i).translate(x, 0.14 + h * j / 6, z));
    }
    if (i % 2 === 0) flower(pot, x, 0.137 + h, z, i === 0 ? 1.1 : 0.83);
  }
  const tips = [-1, 1].map(s => {
    const tip = new Node();
    root.add(tip);
    tip.name = s > 0 ? 'first flower' : 'second flower';
    const x = 0.057 * s, h = 0.123 + 0.023 * s;
    greens.push(stem(h).translate(x, 0.137, -0.057));
    part(stem(0.059), green, tip);
    for (const k of [-1, 1]) part(ball(0.013, 0.037, 0.006).rotateZ(k * 1.03), leaf, tip, -k * 0.028, 0.031);
    flower(tip, 0, 0.061, 0, 0.72);
    const cut = new Vec3(0.054 + x, soil + h, 0.53);
    return { tip, cut, s };
  });
  part(mergeGeometries(greens), green, pot);
  part(mergeGeometries(leaves), leaf, pot);

  // Rotate around the wooden grip. The outlet and the first drops share a point.
  const can = new Node();
  root.add(can);
  can.name = 'enamel can';
  part(shape.cylinder(0.081, 0.092, 0.153, 24), enamel, can, 0, -0.165);
  for (const y of [-0.235, -0.217, -0.092]) part(ring(y < -0.2 ? 0.091 : 0.081, 0.005), brass, can, 0, y);
  part(ball(0.068, 0.004, 0.068), finish(0x1e4143), can, 0, -0.088);
  // The bail runs diagonally across the can, clear of the spout.
  const bail = new Node();
  can.add(bail);
  bail.name = 'watering can';
  bail.rotation.y = 0.682;
  part(taperTube([-1, 1].flatMap(s => [new Vec3(0.084 * s, s < 0 ? -0.137 : 0, 0),
    new Vec3(0.084 * s, s < 0 ? 0 : -0.137, 0)]), () => 0.008), brass, bail);
  part(shape.cylinder(0.016, 0.016, 0.125, 12).rotateZ(Math.PI / 2), finish(0x7a3e20), bail);
  const mouth = new Vec3(0.303, -0.026, 0);
  part(taperTube([new Vec3(0.06, -0.19, 0), new Vec3(0.151, -0.135, 0), new Vec3(0.244, -0.034, 0), mouth],
    t => 0.03 - t * 0.019), enamel, can);
  part(shape.cylinder(0.023, 0.013, 0.041, 14).rotateZ(-1.53), brass, can, 0.29, -0.026);
  const water = finish(0x92dcee, 0.22);
  const jet = part(shape.cylinder(0.006, 0.004, 1, 8), water, root);
  jet.name = 'watering stream';
  const drops = Array.from({ length: 12 }, () => part(ball(0.004, 0.008, 0.004), water, root));
  // The shears rest on a small block so there is room to get fingers underneath.
  part(shape.roundedBox(0.116, 0.135, 0.163, 2, 0.01), finish(0x8f5332), root, 0.251, top + 0.0675, 0.591);
  const snips = new Node();
  root.add(snips);
  snips.name = 'flower shears';
  const steel = finish(0xe7edf0, 0.68), cord = finish(0xaa3421);
  const blades = [-1, 1].map(s => {
    const half = new Node();
    snips.add(half);
    half.position.set(-0.079, s * 0.003, 0);
    part(shape.cylinder(0.003, 0.015, 0.112, 7).rotateZ(Math.PI / 2).scale(1, 0.22, 1), steel, half, -0.054);
    part(shape.cylinder(0.007, 0.006, 0.079, 8).rotateZ(Math.PI / 2), brass, half, 0.037);
    part(ring(0.026, 0.007).scale(1.5, 1, 0.76), cord, half, 0.088);
    return half;
  });
  part(shape.cylinder(0.011, 0.011, 0.022, 10), brass, snips, -0.079);

  const outlet = new Vec3(), target = new Vec3();
  function update(time: number, e?: Errand, child = false) {
    const watering = e?.task === 'water', trimming = e?.task === 'trim';
    const age = sinceWatering(home, time);
    const w = watering ? e.at : 0, t = trimming ? e.at : 0;
    const lift = ease((w - 0.98) / 1.16) * ease((7.04 - w) / 1.21);
    const turn = ease((w - 1.59) / 1.06) * ease((6.4 - w) / 1.09);
    const tip = ease((w - 2.27) / 0.85) * ease((5.8 - w) / 0.76);
    const tilt = tip * ((child ? 0.635 : 0.731) + 0.042 * Math.sin(w * 3.7));
    can.rotation.set(0, (turn - 1) * 0.972 - turn * (child ? 0.714 : 0.137), -tilt, 'YXZ');
    can.position.set(-0.221 + turn * ((child ? 0.085 : 0.035) + 0.023 * Math.sin(2.6 * w)),
      top + 0.242 + lift * (child ? 0.175 : 0.363) + 0.013 * tip * Math.cos(3 * w), 0.514 - (child ? 0.118 : 0.006) * turn);
    const flow = ease((w - 2.86) / 0.26) * ease((5.53 - w) / 0.26);
    jet.visible = flow > 0;
    if (flow) {
      outlet.copy(mouth).applyQuaternion(can.quaternion).add(can.position);
      jet.position.copy(outlet);
      jet.scale.set(flow, outlet.y - soil, flow);
      jet.position.y -= jet.scale.y / 2;
    }
    for (const [i, drop] of drops.entries()) {
      drop.visible = jet.visible;
      if (!flow) continue;
      const u = (w * 5 + i * 0.267) % 1;
      const r = u * 0.037;
      drop.position.set(outlet.x + r * Math.sin(i * 2.4), soil + 0.115 * u * (1 - u), outlet.z + r * Math.cos(i * 2.4));
      drop.scale.setScalar(flow * (1 - u * 0.65));
    }
    wet.scale.setScalar(Math.max(0.001, ease((age - 2.86) / 2.9) * ease((215 - age) / 170)));
    const raised = ease((t - 1.04) / 1.07) * ease((5.97 - t) / 1.04);
    const aim = ease((t - 1.58) / 0.94) * ease((5.4 - t) / 0.89);
    const across = ease((t - 2.98) / 1.18);
    const squeeze = ease((t - 2.44) / 0.26) * ease((3.15 - t) / 0.31)
      + ease((t - 4.04) / 0.26) * ease((4.75 - t) / 0.31);
    target.copy(tips[1].cut).lerp(tips[0].cut, across);
    snips.position.set(0.292 + (target.x + 0.137 - 0.292) * aim,
      top + 0.149 + raised * (target.y - top - 0.149 + 0.04 * (1 - aim)),
      0.484 + 0.046 * aim - 0.073 * Math.sin(Math.PI * across));
    snips.rotation.y = 1.04 * (1 - aim);
    for (let i = 0; i < 2; i++) {
      const { s, cut, tip: head } = tips[i];
      blades[i].rotation.y = s * (0.24 + 0.17 * raised - 0.38 * squeeze);
      const elapsed = age - (i ? 10.7 : 12.3);
      const fall = Math.min(1, Math.max(elapsed / 0.38, 0));
      const grow = ease((elapsed - 68) / 236);
      head.position.copy(cut);
      if (!grow) {
        head.position.z -= 0.059 * fall;
        head.position.x += 0.04 * s * fall;
        head.position.y -= (cut.y - top - 0.014) * fall * fall;
      }
      head.rotation.z = grow ? 0 : -s * 1.49 * ease(fall);
      head.scale.setScalar(grow || ease((38 - elapsed) / 13));
      head.visible = head.scale.x > 0.001;
    }
    return trimming ? snips : bail;
  }
  return { root, update };
}
export type Flowerpot = ReturnType<typeof flowerpot>;
