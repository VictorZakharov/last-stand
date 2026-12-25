// What the castle's folk do at each stop of their day (data/castle.ts `Deed`): where their hands go and how they lean,
// a moment at a time, and the tools in their hands. A hand's place is in the body's own frame: x to its left, z ahead.
import { Mesh, Node, Vec2, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { CastleSpeaker, Deed, Livery } from '../../data/castle';
import { hold, seat, type Hand } from '../../entities/models/hands';
import { updateJoints } from '../../entities/models/rig';
import { TAU } from '../../util';
import type { Body, Doing } from './folk';
import type { CastleMats } from './mats';
import { bucket } from './kit';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** how long a hammer's blow takes, its lift and its fall (s) */
export const BLOW = 1.15;
/** the share of a blow the hammer's lifted over, before it falls */
const LIFT = 0.72;

/** the wrists' places, written each frame */
const left = V(0, 0, 0), right = V(0, 0, 0);

/** Where the hands and the trunk of one doing `deed` are, `t` seconds into it: written into `doing`. */
export function act(deed: Deed, t: number, doing: Doing): void {
  doing.left = doing.right = null;
  doing.lean = doing.turn = 0;
  if (deed === 'hammer') hammer(t, doing);
  else if (deed === 'ledger') {
    doing.lean = 0.26;
    doing.left = left.set(0.2, 1.0, 0.36);
    // (a line written, then back to the start of the next)
    const line = (t % 3.4) / 3.4;
    const along = line < 0.85 ? line / 0.85 : 1 - (line - 0.85) / 0.15;
    doing.right = right.set(-0.2 + along * 0.13, 1.03 + (line < 0.85 ? 0 : 0.03) + 0.006 * Math.sin(t * 17), 0.35);
  } else if (deed === 'groom') {
    const stroke = t * 2.4;
    doing.lean = 0.08;
    doing.right = right.set(-0.12 + 0.17 * Math.sin(stroke), 1.36 + 0.07 * Math.cos(stroke), 0.42);
    doing.left = left.set(0.2, 1.3, 0.4);
    doing.turn = 0.12 * Math.sin(stroke);
  } else if (deed === 'falcon') {
    doing.left = left.set(0.2, 1.24 + 0.02 * Math.sin(t * 1.4), 0.34);
  } else if (deed === 'stir') {
    const round = t * 1.7;
    doing.lean = 0.12;
    doing.right = right.set(-0.05 + 0.09 * Math.cos(round), 1.16, 0.42 + 0.08 * Math.sin(round));
  } else if (deed === 'warm') {
    doing.lean = 0.06;
    const rub = 0.012 * Math.sin(t * 5) * Math.max(0, Math.sin(t * 0.7));
    doing.left = left.set(0.11, 1.13 + rub, 0.38);
    doing.right = right.set(-0.11, 1.13 - rub, 0.38);
  } else if (deed === 'knead') {
    // (both hands pushed into the dough and drawn back, the weight behind them)
    const push = 0.5 + 0.5 * Math.sin(t * 3.4);
    doing.lean = 0.24 + 0.1 * push;
    doing.left = left.set(0.1, 1.05 - 0.03 * push, 0.33 + 0.11 * push);
    doing.right = right.set(-0.1, 1.05 - 0.03 * push, 0.33 + 0.11 * push);
  } else if (deed === 'fold') {
    // (a corner brought over to the other, and the fold smoothed out)
    const round = (t % 4.2) / 4.2;
    const over = round < 0.5 ? 0.5 - 0.5 * Math.cos(round * TAU) : 0;
    const smoothing = round >= 0.5 ? Math.sin((round - 0.5) * 2 * TAU) : 0;
    doing.lean = 0.2;
    doing.left = left.set(0.24 - 0.2 * over, 1.0 + 0.16 * Math.sin(Math.PI * over), 0.36);
    doing.right = right.set(-0.22 + 0.1 * smoothing, 1.0, 0.36);
  } else if (deed === 'lay') {
    // (a dish set down, then the next)
    const down = 0.5 - 0.5 * Math.cos((t % 2.4) / 2.4 * TAU);
    doing.lean = 0.12 + 0.2 * down;
    doing.right = right.set(-0.14, 1.12 - 0.12 * down, 0.3 + 0.14 * down);
    doing.left = left.set(0.2, 1.1, 0.26);
  } else if (deed === 'polish') {
    // (the cloth run up the blade and back)
    const along = Math.sin(t * 2.7);
    doing.lean = 0.16;
    doing.left = left.set(0.26, 1.08, 0.3);
    doing.right = right.set(-0.1 + 0.16 * along, 1.09, 0.34);
  } else if (deed === 'prune') {
    // (a snip or two, then along to the next stem)
    const along = 0.14 * Math.sin(t * 0.55), bite = 0.02 * Math.max(0, Math.sin(t * 6.5)) * (Math.sin(t * 1.3) > -0.2 ? 1 : 0);
    doing.lean = 0.34;
    doing.turn = along;
    doing.right = right.set(-0.12 - bite + along, 1.08, 0.47);
    doing.left = left.set(0.12 + bite + along, 1.08, 0.47);
  } else if (deed === 'survey') doing.left = left.set(0.27, 1.06, 0.02);
  else if (deed === 'draw') {
    const round = t * 3.2;
    doing.lean = 0.12 + 0.05 * Math.sin(round);
    doing.right = right.set(-0.12, 1.26 + 0.14 * Math.cos(round), 0.4 + 0.1 * Math.sin(round));
    doing.left = left.set(0.1, 1.26 + 0.14 * Math.cos(round), 0.4 + 0.1 * Math.sin(round));
  }
}

/** The hammer lifted slowly to her shoulder and let fall on the anvil, the tongs holding the work still. */
function hammer(t: number, doing: Doing): void {
  const through = (t % BLOW) / BLOW;
  const up = through < LIFT ? 0.5 - 0.5 * Math.cos((through / LIFT) * Math.PI) : 1 - ((through - LIFT) / (1 - LIFT)) ** 2;
  doing.lean = 0.3 - 0.12 * up;
  doing.turn = -0.22 * up;
  doing.right = right.set(-0.13 - 0.13 * up, 0.97 + 0.4 * up, 0.37 - 0.13 * up);
  doing.left = left.set(0.15, 0.98, 0.33);
}

/** Whether a blow lands between `before` and `now` (s into the hammering). */
export const struck = (before: number, now: number): boolean => Math.floor(now / BLOW) > Math.floor(before / BLOW);

function put(parent: Node, geometry: Geometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A tool's handle in `hand`'s fist, `tilt` (rad) off the forearm's line towards straight ahead: its node, +y along it
 *  from where it's held. */
function gripped(joint: Node, hand: Hand, r: number, tilt: number, aside = 0): Node {
  const grip = new Node();
  // (the forearm runs down the joint's -y)
  grip.rotation.set(Math.PI - tilt, 0, aside);
  joint.add(grip);
  seat(hand, grip, r);
  grip.updateWorldMatrix(true, false);
  hold(hand, V(0, 1, 0).transformDirection(grip.matrixWorld), r);
  return grip;
}

/** The guard's spear, stood by his side in his right fist: where his wrist is for it. */
export const SPEAR = { at: V(-0.34, 0, 0.2), wrist: V(-0.33, 1.2, 0.1), high: 2.25 };

function spear(body: Body, mats: CastleMats): Node {
  const node = new Node();
  node.position.copy(SPEAR.at);
  body.root.add(node);
  put(node, shapes.cylinder(0.016, 0.019, SPEAR.high, 8), mats.timber, 0, SPEAR.high / 2, 0);
  const blade = put(node, shapes.cone(0.036, 0.32, 4), mats.steel, 0, SPEAR.high + 0.14, 0);
  blade.scale.z = 0.35;
  put(node, shapes.cylinder(0.022, 0.026, 0.12, 8), mats.iron, 0, SPEAR.high - 0.05, 0);
  return node;
}

/** A recruit's sword of ash and his round shield. */
function blunts(body: Body, mats: CastleMats): void {
  const sword = gripped(body.j.handR, body.hands.R, 0.016, 1.75);
  put(sword, shapes.box(0.045, 0.78, 0.016), mats.planks, 0, 0.47, 0);
  put(sword, shapes.box(0.2, 0.028, 0.03), mats.timber, 0, 0.075, 0);
  put(sword, shapes.cylinder(0.016, 0.016, 0.17, 8), mats.leather, 0, -0.01, 0);
  const shield = new Node();
  shield.position.set(0.075, -0.17, 0.02);
  shield.rotation.z = Math.PI / 2;
  body.j.elbowL.add(shield);
  put(shield, shapes.cylinder(0.3, 0.3, 0.025, 26), mats.boards);
  put(shield, shapes.torus(0.3, 0.014, 6, 30).rotateX(Math.PI / 2), mats.iron);
  put(shield, shapes.sphere(0.075, 14, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI), mats.iron, 0, -0.01, 0);
}

/** What `id` carries, put in their hands: called with the body at rest, before it's first posed. Gives what must be moved
 *  each frame, by the time and the speed it's walked at. */
export function equip(id: CastleSpeaker | Livery, body: Body, mats: CastleMats): ((t: number, speed: number) => void) | null {
  const { j, hands } = body;
  updateJoints(j.root);
  if (id === 'guard') {
    const held = spear(body, mats);
    return (_t, speed) => { held.position.y = speed > 0.1 ? 0.07 : 0; };
  }
  if (id === 'recruit') blunts(body, mats);
  else if (id === 'smith') {
    const hammerGrip = gripped(j.handR, hands.R, 0.015, 1.05);
    put(hammerGrip, shapes.cylinder(0.013, 0.015, 0.36, 8), mats.planks, 0, 0.12, 0);
    put(hammerGrip, shapes.roundedBox(0.055, 0.055, 0.13, 2, 0.008), mats.iron, 0, 0.29, 0);
    const tongs = gripped(j.handL, hands.L, 0.014, 1.0);
    for (const s of [-1, 1]) {
      const arm = put(tongs, shapes.cylinder(0.006, 0.007, 0.5, 6), mats.iron, s * 0.012, 0.18, 0);
      arm.rotation.z = s * 0.045;
    }
  } else if (id === 'chronicler' || id === 'castellan') {
    const quill = gripped(j.handR, hands.R, 0.004, 0.55);
    put(quill, shapes.cone(0.012, 0.2, 5).scale(1, 1, 0.25), mats.canvas, 0, -0.09, 0).rotation.x = Math.PI;
    if (id === 'chronicler') return null;
    const keys = new Node();
    keys.position.set(0.17, 0.02, 0.05);
    j.hips.add(keys);
    put(keys, shapes.torus(0.035, 0.004, 5, 16), mats.steel);
    for (let k = -2; k <= 2; k++) {
      put(keys, shapes.box(0.008, 0.075, 0.004), mats.steel, k * 0.011, -0.07, 0).rotation.z = k * 0.12;
    }
  } else if (id === 'quartermaster') {
    // (the sword he's at, held across him by its hilt)
    const sword = gripped(j.handL, hands.L, 0.014, 1.2, 1.1);
    put(sword, shapes.box(0.04, 0.72, 0.008), mats.steel, 0, 0.46, 0);
    put(sword, shapes.box(0.19, 0.024, 0.026), mats.iron, 0, 0.09, 0);
    put(sword, shapes.cylinder(0.014, 0.014, 0.15, 8), mats.leather);
    put(sword, shapes.sphere(0.022, 10, 8), mats.iron, 0, -0.09, 0);
    put(j.handR, shapes.sphere(0.05, 10, 8).scale(1.1, 0.6, 1), mats.canvas, 0, -0.1, -0.03);
  } else if (id === 'page') {
    const jug = gripped(j.handL, hands.L, 0.013, Math.PI / 2 + 0.05);
    put(jug, shapes.lathe([[0, -0.11], [0.06, -0.11], [0.085, -0.02], [0.05, 0.08], [0.06, 0.13]].map(([r, y]) => new Vec2(r, y)), 16),
      mats.steel, 0, 0, 0.1);
  } else if (id === 'stablehand') {
    const brush = gripped(j.handR, hands.R, 0.02, 1.5);
    put(brush, shapes.roundedBox(0.06, 0.15, 0.03, 2, 0.01), mats.planks, 0, 0, 0.02);
    put(brush, shapes.box(0.05, 0.13, 0.028), mats.straw, 0, 0, 0.046);
  } else if (id === 'cook') {
    const ladle = gripped(j.handR, hands.R, 0.013, 0.3);
    put(ladle, shapes.cylinder(0.011, 0.013, 0.78, 7), mats.planks, 0, 0.24, 0);
    put(ladle, shapes.sphere(0.05, 12, 8), mats.planks, 0, 0.64, 0).scale.y = 0.6;
  } else if (id === 'gardener') {
    // (a pair of shears, a blade to a hand)
    for (const [joint, hand, aside] of [[j.handL, hands.L, 0.16], [j.handR, hands.R, -0.16]] as const) {
      const half = gripped(joint, hand, 0.014, 0.75, aside);
      put(half, shapes.cylinder(0.012, 0.014, 0.24, 8), mats.planks, 0, 0.05, 0);
      put(half, shapes.box(0.03, 0.27, 0.006), mats.steel, 0, 0.29, 0);
    }
  } else if (id === 'falconer') {
    put(j.elbowL, shapes.cylinder(0.062, 0.05, 0.2, 14), mats.leather, 0, -0.17, 0);
    put(j.elbowL, shapes.torus(0.061, 0.006, 6, 18).rotateX(Math.PI / 2), mats.leather, 0, -0.07, 0);
  } else if (id === 'carrier') return yoke(body, mats);
  return null;
}

/** The water carrier's yoke across his shoulders, a pail swinging from each end. */
function yoke(body: Body, mats: CastleMats): (t: number, speed: number) => void {
  const beam = new Node();
  beam.position.set(0, 0.235, -0.075);
  body.j.chest.add(beam);
  put(beam, shapes.capsule(0.028, 1.18, 4, 10).rotateZ(Math.PI / 2), mats.timber);
  const pails = [-1, 1].map((side) => {
    const rope = new Node();
    rope.position.set(side * 0.6, 0, 0);
    beam.add(rope);
    put(rope, shapes.cylinder(0.006, 0.006, 0.55, 5), mats.sack, 0, -0.275, 0);
    bucket(rope, mats, 0, -0.96, 0);
    return rope;
  });
  return (t, speed) => {
    pails.forEach((pail, k) => {
      const swing = 0.03 + 0.06 * Math.min(1, speed);
      pail.rotation.set(Math.sin(t * 4.1 + k) * swing, 0, Math.sin(t * 2.9 + k * 2) * swing * 0.6);
    });
  };
}
