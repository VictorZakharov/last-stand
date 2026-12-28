// What the castle's folk do at each stop of their day (data/castle.ts `Deed`): where their hands go and how they lean,
// a moment at a time, and the tools in their hands. A hand's place is in the body's own frame: x to its left, z ahead.
import type { CastleSpeaker, Deed, Livery } from '../../data/castle';
import { Mat4, mergeGeometries, Mesh, Node, Outline, Quat, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistAxisLocal, fistTurn, hold, poseHand, seat, seatHeld, type Hand } from '../../entities/models/hands';
import { updateJoints } from '../../entities/models/rig';
import { clamp, damp } from '../../util';
import { turningLeaf } from './bound';
import { feather } from './clothing';
import { bearsFalcon, FIST, FIST_HELD, REWARD, showReward } from './fist';
import type { Body, Doing } from './folk';
import { beltTools } from './groom';
import type { CastleMats } from './mats';
import { PALM_DEPTH, remaining, SCOOP } from './oats';
import type { Routine } from './routine';
import { NAPKIN, pitcher, PITCHER } from './serving';
import { tongsOf } from './smithTools';
import { APRON_PITCH, HANDLE, SHEARS_CRANK, TONG_ELBOW } from './toolRest';
import { bent, blade, shield as paintedShield } from './wares';
import { yoke } from './yoke';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** how long a hammer's blow takes, its lift and its fall (s) */
export const BLOW = 1.15;
/** the share of a blow the hammer's lifted over, before it falls */
const LIFT = 0.65;

/** how high the wrists are for the fingers to lie on the housekeeper's linen (m) */
export const LINEN = 0.965;
/** Movement of the dough in time with the hands. */
export const doughPress = (t: number): number => 0.5 + 0.5 * Math.sin(t * 3.4);

/** the wrists' places, written each frame */
const left = V(0, 0, 0), right = V(0, 0, 0);

/** Where the hands and the trunk of one doing `deed` are, `t` seconds into it: written into `doing`. */
export function act(deed: Deed, t: number, doing: Doing, inside = false): void {
  doing.left = doing.right = null;
  doing.lean = doing.turn = 0;
  if (deed === 'hammer') hammer(t, doing);
  else if (deed === 'ledger') {
    doing.lean = 0.254 + 0.013 * Math.sin(t * 1.8);
    doing.turn = 0.032 * Math.sin(t * 1.9);
    doing.left = left.set(0.17, 1.065, 0.46);
    // (a line written, then back to the start of the next)
    const line = (t % 3.4) / 3.4;
    const along = line < 0.85 ? line / 0.85 : 1 - (line - 0.85) / 0.15;
    doing.right = right.set(-0.2 + along * 0.13, (inside ? 1.095 : 1.084) + 0.048 * Math.sin(Math.PI * Math.max(0,
      (line - 0.85) / 0.15)) + 0.004 * Math.sin(t * 17), 0.46);
  } else if (deed === 'groom') {
    // The other wrist follows the moving horse in brushReach.
    doing.left = left.set(0.19, 1.08 + 0.018 * Math.sin(t * 2.4), 0.19);
  } else if (deed === 'falcon') {
    // (Needle's called in as she comes round, and set down on the fist held out for her)
    const { call } = FIST;
    doing.left = left.copy(FIST_HELD).add(aim.set(0, 0.012 * Math.sin(t * 1.4) + call * 0.06, call * 0.05));
    doing.turn = -0.12 * call;
    // Keep the hand beside the pouch between calls. Switching out of the
    // arm swing halfway through a short call whipped the wrist up to the face.
    doing.right = right.set(-0.266 + 0.226 * call, 1.025 + 0.485 * call, 0.156 + 0.074 * call);
  } else if (deed === 'stir') {
    const round = t * 1.7;
    doing.lean = 0.22 + 0.04 * Math.sin(round);
    doing.turn = 0.08 * Math.cos(round);
    doing.right = right.set(-0.08 + 0.105 * Math.cos(round), inside ? 1.37 : 1.224, 0.48 + 0.07 * Math.sin(round));
  } else if (deed === 'warm') {
    doing.lean = 0.09 + 0.032 * Math.sin(t * 1.4);
    const rub = 0.012 * Math.sin(t * 5) * Math.max(0, Math.sin(t * 0.7));
    doing.left = left.set(0.11, 1.13 + rub, 0.38);
    doing.right = right.set(-0.11, 1.13 - rub, 0.38);
  } else if (deed === 'knead') {
    // (both hands pushed into the dough and drawn back, the weight behind them)
    const push = doughPress(t);
    doing.lean = 0.24 + 0.1 * push;
    doing.left = left.set(0.1, 1.146 - 0.056 * push, 0.464 + 0.093 * push);
    doing.right = right.set(-0.1, 1.146 - 0.056 * push, 0.464 + 0.093 * push);
  } else if (deed === 'fold') {
    // Ready at the table. Linen takes both wrists once the job starts.
    doing.lean = 0.28;
    doing.left = left.set(0.21, LINEN, 0.46);
    doing.right = right.set(-0.22, LINEN, 0.45);
  } else if (deed === 'lay') {
    // The spout follows the cup after the base pose is set.
    doing.right = right.copy(NAPKIN);
    doing.left = left.copy(PITCHER);
  } else if (deed === 'polish') {
    // (the cloth run up the blade and back)
    const along = Math.sin(t * 2.7);
    doing.turn = -0.11 * along;
    doing.lean = 0.16 - 0.045 * along;
    doing.left = left.set(0.26, 1.08, 0.3);
    doing.right = right.set(-0.1 + 0.16 * along, 1.09, 0.34);
  } else if (deed === 'prune') {
    // (a snip or two, then along to the next stem)
    const along = 0.14 * Math.sin(t * 0.55), bite = 0.072 * Math.max(0, Math.sin(t * 6.5)) * Math.min(1, Math.max(0, 4 * Math.sin(t * 1.3) + 1));
    doing.lean = 0.97;
    doing.turn = along;
    doing.right = right.set(-0.083 - bite + along, 0.744, 0.55);
    doing.left = left.set(0.083 + bite + along, 0.744, 0.55);
  } else if (deed === 'guard') {
    doing.turn = 0.07 * Math.sin(t * 1.32);
    doing.left = left.set(0.154, 1.1 + 0.009 * Math.sin(t * 2.1), 0.21);
  } else if (deed === 'survey') {
    const scan = Math.sin(t * 0.84);
    doing.turn = 0.2 * scan;
    doing.left = left.set(0.23, 1.06 + 0.015 * scan, 0.07);
  }
  else if (deed === 'draw') {
    const round = t * 3.2;
    doing.lean = 0.12 + 0.05 * Math.sin(round);
    // Lift the pails with the shoulders while keeping both hands on the yoke.
    doing.turn = Math.sin(round * 0.5) * 0.08;
  }
}

/** The hammer lifted slowly, up and out past her shoulder, clear of her head, and let fall on the anvil; the tongs hold the
 *  work still. */
function hammer(t: number, doing: Doing): void {
  const through = Math.max(0, (t % BLOW) / BLOW - 0.075) / 0.925;
  const up = through < LIFT ? 0.5 - 0.5 * Math.cos((through / LIFT) * Math.PI)
    : 0.5 + 0.5 * Math.cos((through - LIFT) / (1 - LIFT) * Math.PI);
  doing.lean = 0.3 - 0.12 * up;
  doing.turn = -0.22 * up;
  doing.right = right.set(-0.264 - 0.166 * up, 1.002 + 0.555 * up, 0.43 - 0.222 * up);
  doing.left = left.set(0.198, 1.101, 0.329);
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

/** Small metal fittings stay rigid in their parent's frame. Merge them at build
 *  time just like the still room, leaving named contact points and hinges intact. */
function fittings(part: Node): void {
  const sets = new Map<Material, Mesh[]>();
  for (const child of part.children) {
    const mesh = child as Mesh;
    if (!mesh.isMesh || mesh.name || Array.isArray(mesh.material)) continue;
    const set = sets.get(mesh.material) ?? [];
    set.push(mesh);
    sets.set(mesh.material, set);
  }
  for (const [material, set] of sets) {
    if (set.length < 2) continue;
    const indexed = set.every(mesh => mesh.geometry.index);
    const pieces = set.map(mesh => {
      mesh.updateMatrix();
      part.remove(mesh);
      const g = mesh.geometry;
      return (!indexed && g.index ? g.toNonIndexed() : g).applyMatrix4(mesh.matrix);
    });
    put(part, mergeGeometries(pieces), material);
  }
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

/** Turn a tool in the fist after the arm has reached. The direction is in the wearer's frame.
 *  Re-seat it after turning the fingers, or the handle slides out as the elbow bends. */
function guide(body: Body, hand: Hand, tool: Node, radius: number, palmUp?: Vec3, slant = 0) {
  const axis = V(0, 1, 0), direction = new Vec3(), inverse = new Quat(), rotation = new Quat();
  return (x: number, y: number, z: number): void => {
    const joint = hand.vis.parent!;
    body.root.getWorldQuaternion(rotation);
    joint.getWorldQuaternion(inverse).invert();
    direction.set(x, y, z).normalize();
    tool.quaternion.setFromUnitVectors(axis, direction).premultiply(rotation).premultiply(inverse);
    // A forearm nearly parallel to a tool gives no stable reference for the palm.
    const up = palmUp && aim.copy(palmUp).applyQuaternion(rotation);
    hold(hand, direction.applyQuaternion(rotation), radius, up, slant);
    seatHeld(hand, tool, radius);
  };
}

export type Carry = (t: number, speed: number, deed: Deed, dt: number, routine: Routine) => void;

/** The guard's spear, stood by his side in his right fist: where his wrist is for it. */
export const SPEAR = { wrist: V(-0.33, 1.2, 0.16), high: 2.25 };

function spear(body: Body, mats: CastleMats): Node {
  const grip = new Node(), node = new Node();
  node.name = 'spear shaft';
  body.j.handR.add(grip);
  grip.add(node);
  put(node, shapes.cylinder(0.016, 0.019, SPEAR.high, 8), mats.timber, 0, SPEAR.high / 2, 0);
  const blade = put(node, shapes.cone(0.036, 0.32, 4), mats.steel, 0, SPEAR.high + 0.14, 0);
  blade.scale.z = 0.35;
  put(node, shapes.cylinder(0.022, 0.026, 0.12, 8), mats.iron, 0, SPEAR.high - 0.05, 0);
  for (const y of [0.04, 1.07, 1.31, 2.12]) put(node, shapes.cylinder(0.023, 0.023, 0.033, 10), mats.gold, 0, y, 0);
  for (const y of [0.101, SPEAR.high - 0.147]) {
    put(node, shapes.cylinder(0.02, 0.021, 0.058, 10), mats.iron, 0, y);
    put(node, shapes.torus(0.021, 0.003, 4, 10).rotateX(Math.PI / 2), mats.gold, 0, y + 0.019);
  }
  fittings(node);
  return grip;
}

/** how an archer on a tower has a bow: strung, its lower end by a foot, and where the hand on its grip is (m) */
export const BOW = { wrist: V(-0.33, 1.02, 0.18), high: 1.78 };
/** A yew longbow stood on its end, bent by its string, horn at both tips. */
function longbow(body: Body, mats: CastleMats): Node {
  const grip = new Node(), node = new Node();
  node.name = 'spear shaft';
  body.j.handR.add(grip);
  grip.add(node);
  const { high } = BOW;
  const at = (share: number): Vec3 => V(0, 0.03 + share * high, 0.17 * (1 - (share * 2 - 1) ** 2) - 0.17);
  bent(node, Array.from({ length: 11 }, (_, k) => at(k / 10)), 0.0165, mats.planks, 26, 7);
  const horn = bent(node, [at(0), V(0, -0.03, -0.155)], 0.012, mats.leather, 3, 6);
  bent(node, [at(1), V(0, high + 0.09, -0.155)], 0.012, mats.leather, 3, 6);
  bent(node, [at(0), at(1)], 0.0028, mats.sack, 1, 4);
  put(node, shapes.cylinder(0.022, 0.022, 0.13, 9), mats.leather, 0, 0.03 + high / 2, 0);
  // The shaft origin sits on the stone. The angled horn extends below
  // its centreline, so seat the lowest edge of the actual ferrule there.
  const points = horn.geometry.attributes.position;
  let low = Infinity;
  for (let i = 0; i < points.count; i++) low = Math.min(low, points.getY(i));
  for (const part of node.children) part.position.y -= low;
  if (import.meta.env.DEV) node.userData.longbow = true;
  fittings(node);
  return grip;
}

/** Each recruit carries a different colour. Seat the shield on a vertical fist grip first.
 *  Once both poses are known the attacking blade can aim at the other shield's boss. */
export function practiceArms(body: Body, mats: CastleMats, blue: boolean) {
  updateJoints(body.root);
  const sword = gripped(body.j.handR, body.hands.R, 0.016, 1.75);
  sword.name = 'practice sword';
  const colour = blue ? mats.blue : mats.red;
  put(sword, shapes.roundedBox(0.051, 0.78, 0.022, 2, 0.01), mats.planks, 0, 0.47, 0);
  put(sword, shapes.box(0.012, 0.65, 0.024), mats.timber, 0, 0.46, 0);
  put(sword, shapes.roundedBox(0.225, 0.029, 0.035, 2, 0.008), mats.timber, 0, 0.075, 0);
  put(sword, shapes.cylinder(0.016, 0.016, 0.17, 8), mats.leather, 0, -0.01, 0);
  put(sword, shapes.sphere(0.029, 8, 6), mats.iron, 0, -0.106, 0);
  for (const y of [0.105, 0.132]) put(sword, shapes.box(0.055, 0.014, 0.026), colour, 0, y, 0);
  const handle = gripped(body.j.handL, body.hands.L, 0.017, 1.45);
  put(handle, shapes.cylinder(0.017, 0.017, 0.21, 8), mats.leather);
  for (const y of [-0.1, 0.1]) put(handle, shapes.box(0.036, 0.022, 0.08), mats.iron, 0, y, 0.032);
  const shield = new Node();
  shield.name = 'practice shield';
  shield.position.z = 0.076;
  handle.add(shield);
  // Match the armoury's painted shields. The boss crown is 78 mm ahead
  // of the grip's shield frame, the point the opposing blade meets.
  paintedShield(shield, mats, 0, 0, -0.008, 0.304, blue ? 'star' : 'bars');
  put(shield, shapes.circle(0.302, 24).rotateY(Math.PI), mats.boards, 0, 0, -0.027);
  for (const y of [-0.1, 0.1]) {
    put(shield, shapes.roundedBox(0.478, 0.036, 0.013, 1, 0.004), mats.timber, 0, y, -0.032);
    for (const side of [-1, 1]) put(shield, shapes.sphere(0.009, 6, 4), mats.iron, side * 0.204, y, -0.038);
  }
  fittings(shield);
  fittings(handle);
  fittings(sword);
  const forearm = new Vec3(), axis = new Vec3(), inverse = new Quat();
  const up = V(0, 1, 0);
  const brace = guide(body, body.hands.L, handle, 0.017, undefined, -0.22);
  const roll = new Vec3(), across = new Vec3(), palm = new Vec3();
  const bladeFrame = new Mat4();
  const grip = new Vec3(), towards = new Vec3(), target = new Vec3(), guard = new Vec3();
  return {
    shield,
    block(tilt: number) { brace(0, 1, tilt); },
    strike(dt: number, other: Node, wind: number, cut: number, side: number, kick: number, line = 0, release = 0) {
      other.localToWorld(target.set(0, 0, 0.078));
      body.root.worldToLocal(target);
      body.j.elbowR.getWorldQuaternion(inverse);
      forearm.copy(up).applyQuaternion(inverse);
      body.j.handR.getWorldQuaternion(inverse).invert();
      // The hand moves slightly as the grip turns. Refine the direction from the seated hilt.
      for (let pass = 0; pass < 2; pass++) {
        body.root.worldToLocal(sword.getWorldPosition(grip));
        towards.subVectors(target, grip).normalize();
        guard.set(-0.17 - side * wind * 0.74, 0.92 - 0.26 * wind, 0.36 - 0.88 * wind).normalize();
        if (line > 0) guard.lerp(towards, wind * 0.85);
        if (line < 0) guard.y -= 1.25 * wind;
        guard.x -= release * side * 0.55;
        guard.y -= release * 0.25;
        guard.lerp(towards, cut);
        axis.set(guard.x - kick * side * 0.14, guard.y + kick * 0.33, guard.z).transformDirection(body.root.matrixWorld);
        const slant = -0.49 * forearm.dot(axis);
        // Roll the grip along the forearm. At full extension the blade
        // and forearm can line up, leaving the palm no stable reference.
        // Carry its last bearing through that part of the strike.
        palm.copy(roll).projectOnPlane(axis);
        if (palm.lengthSq() < 0.001) palm.copy(forearm).projectOnPlane(axis);
        palm.normalize();
        const angle = Math.atan2(across.crossVectors(palm, forearm).dot(axis), palm.dot(forearm));
        palm.applyAxisAngle(axis, clamp(angle, -9 * dt, 9 * dt));
        hold(body.hands.R, axis, 0.016, palm, slant);
        // The crossguard turns with the palm. Its long axis stays in the
        // cutting plane, even when the point swings below the hand.
        bladeFrame.makeBasis(palm, axis, across.crossVectors(palm, axis));
        sword.quaternion.setFromRotationMatrix(bladeFrame).premultiply(inverse);
        seatHeld(body.hands.R, sword, 0.016);
        if (pass) roll.copy(palm);
      }
    },
  };
}

const aim = new Vec3();

/** What `id` carries, put in their hands: called with the body at rest, before it's first posed. Gives what must be moved
 *  each frame, by the time and the speed it's walked at. */
export function equip(id: CastleSpeaker | Livery, body: Body, mats: CastleMats, inside = false, upper = false, bow = false): Carry | null {
  const { j, hands } = body;
  updateJoints(j.root);
  if (id === 'guard') {
    const held = bow ? longbow(body, mats) : spear(body, mats);
    const align = guide(body, hands.R, held, 0.018);
    const shaft = held.children[0];
    return () => {
      align(0, 1, 0);
      const grip = body.root.worldToLocal(held.getWorldPosition(aim));
      // Lift with the arm, keeping the fist between the same bands.
      shaft.position.y = bow ? -grip.y : -Math.min(grip.y, SPEAR.wrist.y);
    };
  }
  if (id === 'gateSergeant' || id === 'housekeeper') return keyRing(body, mats, id === 'gateSergeant');
  if (id === 'smith') {
    const hammerGrip = gripped(j.handR, hands.R, 0.015, 1.05);
    put(hammerGrip, shapes.cylinder(0.013, 0.015, 0.36, 8), mats.planks, 0, 0.12, 0);
    for (let i = 0; i < 4; i++) put(hammerGrip, shapes.cylinder(0.017, 0.017, 0.025, 8), mats.leather, 0, i * 0.03 - 0.048);
    put(hammerGrip, shapes.roundedBox(0.082, 0.078, 0.15, 2, 0.008), mats.cast, 0, 0.29, 0).name = 'hammer head';
    fittings(hammerGrip);
    const tongs = gripped(j.handL, hands.L, 0.014, 1.0);
    tongs.name = 'smith tongs';
    const shaft = tongsOf(tongs, mats);
    const elbow = new Vec3(), brace = new Vec3(), local = new Quat();
    const strike = guide(body, hands.R, hammerGrip, 0.015, elbow, 0.27);
    const pinch = guide(body, hands.L, tongs, 0.014, brace);
    // Roll the head about the handle by its bearing at impact. At the bottom
    // of the swing the handle is horizontal and the striking face level.
    const flat = new Quat().setFromAxisAngle(V(0, 1, 0), Math.atan(0.35));
    let swing = 1;
    return (_t, _speed, _deed, dt, { action, putAway }) => {
      swing = damp(swing, action === 'hammer' ? 1 : 0, 8, dt);
      const h = body.root.worldToLocal(j.handR.getWorldPosition(aim)).y;
      const lift = Math.min(1, Math.max(0, (h - 1.002) / 0.555)) * swing;
      elbow.set(-0.28 - 0.47 * swing + 0.68 * lift, 0.25 + 0.5 * swing - 1.66 * lift, -0.8 + 0.25 * swing);
      strike(-0.25 + 0.6 * swing - 0.86 * lift, -0.732 * (1 - swing) + lift, 1 - 0.9 * lift);
      hammerGrip.quaternion.multiply(flat);
      // Follow the forearm while working, then turn to meet the grip in its fork.
      brace.set(0, 1, 0).applyQuaternion(j.handL.getWorldQuaternion(local));
      brace.applyQuaternion(body.root.getWorldQuaternion(local).invert()).lerp(TONG_ELBOW, putAway);
      pinch(shaft.x, shaft.y, shaft.z);
    };
  } else if (id === 'chronicler' || id === 'castellan') {
    const quill = gripped(j.handR, hands.R, 0.004, 0.55);
    quill.name = 'writing quill';
    // (a goose's: built along x from its barrel, turned to run up from his fist)
    const plume = new Node();
    plume.rotation.z = -Math.PI / 2;
    quill.add(plume);
    feather(plume, mats, [V(-0.02, 0, 0), V(0.09, 0.006, 0), V(0.18, 0.022, 0), V(0.27, 0.052, 0)], 0.017);
    put(quill, shapes.cylinder(0.002, 0.004, 0.20, 6), mats.iron, 0, 0.06, 0);
    turningLeaf(body.root, mats, inside ? 0.3 : 0.25, inside ? 0.42 : 0.36, true);
    if (id === 'chronicler') return null; // Register handles his pen and leaf for the whole round.
    const stamp = gripped(j.handR, hands.R, 0.017, 0.2);
    stamp.name = 'signet';
    put(stamp, shapes.cylinder(0.017, 0.018, 0.142, 10), mats.timber);
    put(stamp, shapes.sphere(0.024, 10, 7), mats.leather, 0, -0.073);
    put(stamp, shapes.cylinder(0.03, 0.023, 0.024, 12), mats.gold, 0, 0.072);
    return keyRing(body, mats, false);
  } else if (id === 'quartermaster') {
    // (the sword he's at, held across him by its hilt)
    const sword = gripped(j.handL, hands.L, 0.014, 1.2, 1.1);
    const steel = new Node();
    steel.position.y = 0.09;
    steel.rotation.z = Math.PI;
    blade(steel, mats.steel, 0.05, 0.73, 0.012);
    sword.add(steel);
    put(sword, shapes.roundedBox(0.19, 0.024, 0.026, 2, 0.005), mats.iron, 0, 0.09, 0);
    put(sword, shapes.cylinder(0.014, 0.014, 0.15, 8), mats.leather);
    put(sword, shapes.sphere(0.022, 10, 8), mats.iron, 0, -0.09, 0);
    fittings(sword);
    const cloth = put(body.root, shapes.roundedBox(0.112, 0.2, 0.024, 2, 0.01), mats.canvas);
    put(cloth, shapes.roundedBox(0.115, 0.025, 0.016, 2, 0.006), mats.canvas, 0.002, 0.091, 0.008);
    cloth.name = 'oiling cloth';
    sword.name = 'polished sword';
    return null; // SwordWork solves the left grip before the cloth can meet the blade.
  } else if (id === 'page') {
    const jug = gripped(j.handL, hands.L, 0.013, Math.PI / 2 + 0.05);
    pitcher(jug, mats);
    fittings(jug);
    jug.name = 'serving pitcher';
    if (upper) return null; // The gallery's jug belongs to the landing between visits.
    const stream = put(body.root, shapes.cylinder(0.009, 0.006, 1, 6), mats.water);
    stream.name = 'pouring water';
    stream.visible = false;
    stream.castShadow = false;
    const level = guide(body, hands.L, jug, 0.013);
    return (_t, _speed, _deed, _dt, { action }) => {
      stream.visible = false;
      if (action !== 'serve') level(0, 1, 0);
    };
  } else if (id === 'stablehand') {
    const brush = gripped(j.handR, hands.R, 0.016, 1.5);
    if (import.meta.env.DEV) body.root.userData.groomHands = { ...hands, hips: j.hips, hipY: j.P.hipY };
    brush.name = 'grooming brush';
    put(brush, shapes.cylinder(0.016, 0.016, 0.136, 10), mats.planks);
    for (const end of [-1, 1]) {
      put(brush, shapes.cylinder(0.017, 0.017, 0.01, 10), mats.leather, 0, end * 0.059, 0);
      put(brush, shapes.box(0.022, 0.012, 0.024), mats.planks, 0, end * 0.062, 0.015);
    }
    put(brush, shapes.roundedBox(0.06, 0.15, 0.014, 2, 0.006), mats.planks, 0, 0, 0.026);
    for (let i = -3; i <= 3; i++) put(brush, shapes.box(0.05, 0.015, 0.028), mats.straw, 0, i * 0.019, 0.046);
    for (const side of [-1, 1]) put(brush, shapes.box(0.006, 0.137, 0.011), mats.leather, side * 0.029, 0, 0.029);
    fittings(brush);
    const morsel = new Node();
    hands.L.vis.add(morsel);
    morsel.position.set(0, -0.09, -PALM_DEPTH);
    morsel.name = 'oats';
    put(morsel, shapes.sphere(1, 9, 6).scale(0.029, 0.034, 0.017), mats.straw, 0, 0, -0.016);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 16);
      const grain = shapes.sphere(1, 5, 3).scale(0.004, 0.008, 0.004).rotateZ(a);
      put(morsel, grain, mats.straw, 0.026 * r * Math.sin(a), 0.031 * r * Math.cos(a), -0.031 + 0.012 * r * r);
    }
    fittings(morsel);
    const pad = put(j.handL, shapes.roundedBox(0.119, 0.132, 0.033, 2, 0.01), mats.leather, 0, -0.084, -0.038);
    pad.name = 'grooming pad';
    return (_t, _speed, _deed, _dt, routine) => {
      const { action, u } = routine;
      morsel.visible = action === 'feed' && u >= SCOOP && u < 0.74;
      if (morsel.visible) morsel.scale.setScalar(remaining(u));
      beltTools(body, brush, pad, routine);
    };
  } else if (id === 'gardener') {
    // Both blades pivot about one pin. Rest the handles together while carrying them.
    const shears = new Node();
    body.root.add(shears);
    const blades = [-1, 1].map((side) => {
      const blade = new Node();
      blade.name = 'shears blade';
      shears.add(blade);
      put(blade, shapes.cylinder(0.014, 0.018, 0.2, 8).rotateX(Math.PI / 2), mats.planks, 0, 0, -0.15);
      put(blade, shapes.cylinder(0.018, 0.018, 0.035, 8).rotateX(Math.PI / 2), mats.gold, 0, 0, -0.056);
      // (cranked at the pin, so the blades have closed before the hands meet)
      const steel = new Node();
      steel.name = 'shears cutting edge';
      steel.rotation.y = -side * SHEARS_CRANK;
      steel.position.y = side * 0.0035;
      blade.add(steel);
      put(blade, shapes.cylinder(0.008, 0.01, 0.06, 7).rotateX(Math.PI / 2), mats.iron, 0, 0, -0.02);
      const edge = new Outline();
      edge.moveTo(-0.012 * side, -0.02);
      edge.lineTo(0.026 * side, 0.02);
      edge.quadraticCurveTo(0.03 * side, 0.14, 0, 0.265);
      edge.quadraticCurveTo(-0.008 * side, 0.12, -0.012 * side, -0.02);
      put(steel, shapes.extrude(edge, { depth: 0.005, bevelEnabled: false, curveSegments: 6 }).rotateX(Math.PI / 2), mats.steel);
      return blade;
    });
    put(shears, shapes.cylinder(0.018, 0.018, 0.024, 10), mats.gold);
    // (where each palm closes, read off the hand as it was last turned: placed by the wrists, a handle ran past its fist)
    const palms = [j.handL, j.handR].map((joint) => {
      const palm = new Node();
      palm.name = 'shears palm';
      joint.add(palm);
      return palm;
    });
    const grips = [hands.L, hands.R].map((hand, i) => ({
      hand, blade: blades[i], palm: palms[i], wrist: new Vec3(), centre: new Vec3(),
      thumb: new Vec3(), up: V(-0.68 * hand.s, -0.92, -0.7), slant: -hand.s * 0.56,
      offset: fistAxisLocal(hand, 0.014, new Vec3()).multiplyScalar(hand.vis.scale.x),
    }));
    const across = new Vec3(), over = new Vec3(), ahead = new Vec3(), lie = new Mat4();
    const rotation = new Quat(), at = new Vec3();
    let tilt = 0.33, raised = 0;
    return (_t, _speed, _deed, dt, { action, onArch, putAway }) => {
      const cutting = action === 'prune' || action === 'snip';
      tilt = damp(tilt, onArch ? 0.06 : cutting ? 0.94 : action ? 0 : 0.33, 8, dt);
      const pitch = tilt + (APRON_PITCH - tilt) * putAway;
      raised = damp(raised, onArch ? 1 : 0, 8, dt);
      for (const g of grips) {
        body.root.worldToLocal(g.hand.vis.parent!.getWorldPosition(g.wrist));
        body.root.worldToLocal(g.palm.getWorldPosition(g.centre));
        // On the upright the elbows sit wider than the wrists. Ease the
        // grip around each handle as the shears come up from the hip.
        g.up.set(-0.68 * g.hand.s, -0.92, -0.7).normalize();
        if (raised > 0.001) {
          const elbow = g.hand.s > 0 ? j.elbowL : j.elbowR;
          body.root.worldToLocal(elbow.getWorldPosition(at)).sub(g.wrist).normalize();
          g.up.lerp(at, raised * 0.54);
        }
      }
      // The fingers move the handles, whose angle in turn moves the grip.
      // Solve just the two centres in the body frame, then wrap the fingers once.
      const [left, right] = grips;
      for (let pass = 0; pass < 10; pass++) {
        across.subVectors(left.centre, right.centre);
        const half = Math.min(HANDLE * 0.9, across.length() / 2), reach = Math.sqrt(HANDLE ** 2 - half ** 2);
        across.normalize();
        over.crossVectors(ahead.set(0, -Math.sin(pitch), Math.cos(pitch)), across).normalize();
        ahead.crossVectors(across, over);
        shears.quaternion.setFromRotationMatrix(lie.makeBasis(across, over, ahead));
        shears.position.lerpVectors(left.centre, right.centre, 0.5).addScaledVector(ahead, reach);
        let error = 0;
        for (const g of grips) {
          const angle = -g.hand.s * Math.atan2(half, reach);
          g.blade.rotation.y = angle;
          g.thumb.set(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(shears.quaternion);
          fistTurn(g.hand, g.thumb, g.up, rotation, g.slant);
          at.copy(g.offset).applyQuaternion(rotation).add(g.wrist);
          error = Math.max(error, at.distanceToSquared(g.centre));
          g.centre.lerp(at, 0.76);
        }
        if (error < 0.0003 ** 2) break;
      }
      for (const g of grips) {
        hold(g.hand, g.thumb.transformDirection(body.root.matrixWorld), 0.014,
          aim.copy(g.up).transformDirection(body.root.matrixWorld), g.slant);
        seatHeld(g.hand, g.palm, 0.014);
      }
    };
  } else if (id === 'falconer') {
    const morsel = new Node();
    morsel.name = 'falcon reward';
    hands.R.vis.add(morsel);
    morsel.visible = false;
    morsel.position.copy(REWARD);
    put(morsel, shapes.roundedBox(0.035, 0.031, 0.023, 2, 0.008), mats.crimson);
    put(morsel, shapes.sphere(0.009, 7, 5), mats.bread, 0.006, -0.006, -0.007);
    put(j.elbowL, shapes.cylinder(0.062, 0.05, 0.2, 14), mats.leather, 0, -0.17, 0);
    put(j.elbowL, shapes.torus(0.061, 0.006, 6, 18).rotateX(Math.PI / 2), mats.leather, 0, -0.07, 0);
    return () => {
      // (on the gauntlet's cuff, behind the knuckles)
      j.elbowL.localToWorld(FIST.at.set(0, -0.2, 0));
      FIST.at.y += 0.052;
      FIST.facing = body.root.rotation.y;
      showReward(body, morsel);
      // (shut under her, whatever the hand was opened for)
      if (!bearsFalcon()) return;
      poseHand(hands.L, 1.15, 0);
    };
  } else if (id === 'carrier') return yoke(body, mats);
  return null;
}

/** Only one ring per uniform. The gate sergeant inspects two different objects. */
function keyRing(body: Body, mats: CastleMats, gate: boolean): null {
  const { j } = body;
  const keys = new Node();
  keys.name = 'warded keys';
  keys.position.set(gate ? -0.183 : 0.168, 1.002 - j.P.hipY, 0.144);
  j.hips.add(keys);
  put(keys, shapes.torus(0.035, 0.004, 5, 16), mats.steel);
  for (let k = -2; k <= 2; k++) {
    const a = k * 0.31;
    put(keys, shapes.torus(0.009, 0.0025, 4, 8).rotateY(Math.PI / 2).translate(0, -0.034, 0).rotateZ(a), mats.gold);
    put(keys, shapes.box(0.006, 0.062, 0.005).translate(0, -0.073, 0).rotateZ(a), mats.steel);
    put(keys, shapes.box(0.015, 0.012, 0.005).translate(0.005, -0.099, 0).rotateZ(a), mats.gold);
  }
  fittings(keys);
  // Two studs cradle the upper arc, leaving the crown of the ring free
  // for the finger and thumb. Their heads catch it as the wearer walks.
  const hook = new Node();
  hook.name = 'key hook';
  hook.position.copy(keys.position);
  j.hips.add(hook);
  put(hook, shapes.roundedBox(0.068, 0.081, 0.026, 1, 0.006), mats.leather, 0, 0.047, -0.049);
  put(hook, shapes.roundedBox(0.078, 0.035, 0.031, 1, 0.005), mats.leather, gate ? 0.02 : -0.02, 0.066, -0.059);
  for (const x of [-0.019, 0.019]) {
    put(hook, shapes.cylinder(0.0057, 0.0057, 0.053, 10).rotateX(Math.PI / 2), mats.gold, x, 0.0175, -0.0145);
    put(hook, shapes.sphere(0.0068, 10, 6), mats.gold, x, 0.0175, 0.012);
    put(hook, shapes.sphere(0.005, 8, 5), mats.gold, x, 0.066, -0.036);
  }
  fittings(hook);
  if (gate) {
    const token = put(j.hips, shapes.cylinder(0.025, 0.025, 0.006, 10).rotateX(Math.PI / 2),
      mats.gold, -0.088, 1.002 - j.P.hipY, 0.194);
    token.name = 'gate token';
    // A short leather tongue buckled to the belt. Only the bottom half of
    // the token sits against it, leaving room for the thumb behind the rim.
    const keeper = new Node();
    keeper.name = 'token keeper';
    keeper.position.copy(token.position);
    j.hips.add(keeper);
    put(keeper, shapes.roundedBox(0.045, 0.103, 0.02, 1, 0.005), mats.leather, 0, 0.027, -0.047);
    put(keeper, shapes.roundedBox(0.061, 0.029, 0.04, 1, 0.005), mats.leather, 0, -0.018, -0.023);
    put(keeper, shapes.roundedBox(0.044, 0.008, 0.021, 1, 0.002), mats.leather, 0, -0.029, -0.005);
    fittings(keeper);
  }
  return null;
}

// Both thumbs point inwards. Reach and grip use the same axis and palm roll.
export const ROLLER = {
  L: V(-1, 0, 0), R: V(1, 0, 0),
  grip: 0.015, barrel: 0.042,
};

/** The maple roller belongs to the bench, even when the baker leaves the kitchen. */
export function rollingPin(table: Node, mats: CastleMats, top: number): Node {
  const axle = new Node();
  axle.name = 'rolling pin';
  table.add(axle);
  const { grip, barrel } = ROLLER;
  axle.position.set(0, top - 0.18, -0.571);
  axle.rotation.z = -Math.PI / 2;
  put(axle, shapes.cylinder(grip, grip, 0.51, 10), mats.planks);
  const drum = put(axle, shapes.cylinder(barrel, barrel, 0.304, 16), mats.timber);
  drum.name = 'maple barrel';
  for (const side of [-1, 1]) put(axle, shapes.cylinder(0.034, 0.034, 0.01, 12), mats.gold, 0, side * 0.153);
  fittings(axle);
  return axle;
}
