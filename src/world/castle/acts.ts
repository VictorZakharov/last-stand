// What the castle's folk do at each stop of their day (data/castle.ts `Deed`): where their hands go and how they lean,
// a moment at a time, and the tools in their hands. A hand's place is in the body's own frame: x to its left, z ahead.
import type { CastleSpeaker, Deed, Livery } from '../../data/castle';
import { KEEP_PLACES, SERVING_CUP } from '../../data/castleKeep';
import { Mat4, mergeGeometries, Mesh, Node, Outline, Quat, Vec3, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistAxisLocal, hold, poseHand, seat, seatHeld, type Hand } from '../../entities/models/hands';
import { updateJoints } from '../../entities/models/rig';
import { damp, TAU } from '../../util';
import { turningLeaf } from './bound';
import { feather } from './clothing';
import { bearsFalcon, FIST, FIST_HELD } from './fist';
import type { Body, Doing } from './folk';
import { brushGrip, padGrip } from './groom';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { napkin, NAPKIN, pitcher } from './serving';
import { tongsOf } from './smithTools';
import { bent, shield as paintedShield } from './wares';
import { yoke } from './yoke';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** how long a hammer's blow takes, its lift and its fall (s) */
export const BLOW = 1.15;
/** the share of a blow the hammer's lifted over, before it falls */
const LIFT = 0.72;
/** from the shears' pin to where a palm closes on a handle (m) */
const HANDLE = 0.18;
/** how far the shears' blades are turned in from their handles' line (rad) */
const SHEARS_CRANK = 0.42;

/** how high the wrists are for the fingers to lie on the housekeeper's linen (m) */
export const LINEN = 0.965;
/** Movement of the dough and linen in time with the hands. */
export const doughPress = (t: number): number => 0.5 + 0.5 * Math.sin(t * 3.4);
export const linenTurn = (t: number): number => 1.48 * (1 - Math.cos((t % 4.2) / 4.2 * TAU));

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
    // (the free hand hangs till she's called: held out before the belt it had nothing to do)
    if (call > 0.04) doing.right = right.set(-0.19 + 0.16 * call, 1.06 + 0.45 * call, 0.17 + 0.06 * call);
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
    // (a corner brought over to the other, and the fold smoothed out)
    const round = (t % 4.2) / 4.2;
    const fold = linenTurn(t);
    const smoothing = round >= 0.5 ? Math.sin((round - 0.5) * 2 * TAU) : 0;
    doing.lean = 0.28;
    doing.left = left.set(0.21 * Math.cos(fold), LINEN + 0.21 * Math.sin(fold), 0.46);
    doing.right = right.set(-0.22 + 0.07 * smoothing, LINEN, 0.45);
  } else if (deed === 'lay') {
    // The pitcher tipped over the waiting cup.
    const down = 0.5 - 0.5 * Math.cos((t % 2.4) / 2.4 * TAU);
    doing.lean = 0.12 + 0.2 * down;
    doing.right = right.copy(NAPKIN);
    doing.left = left.set(0.302 + 0.015 * down, 1.12 + 0.12 * down, 0.31 + 0.106 * down);
  } else if (deed === 'polish') {
    // (the cloth run up the blade and back)
    const along = Math.sin(t * 2.7);
    doing.turn = -0.11 * along;
    doing.lean = 0.16 - 0.045 * along;
    doing.left = left.set(0.26, 1.08, 0.3);
    doing.right = right.set(-0.1 + 0.16 * along, 1.09, 0.34);
  } else if (deed === 'prune') {
    // (a snip or two, then along to the next stem)
    const along = 0.14 * Math.sin(t * 0.55), bite = 0.045 * Math.max(0, Math.sin(t * 6.5)) * Math.min(1, Math.max(0, 4 * Math.sin(t * 1.3) + 1));
    doing.lean = 0.34;
    doing.turn = along;
    doing.right = right.set(-0.1 - bite + along, 1.08, 0.47);
    doing.left = left.set(0.1 + bite + along, 1.08, 0.47);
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
  const up = through < LIFT ? 0.5 - 0.5 * Math.cos((through / LIFT) * Math.PI) : 1 - ((through - LIFT) / (1 - LIFT)) ** 2;
  doing.lean = 0.3 - 0.12 * up;
  doing.turn = -0.22 * up;
  doing.right = right.set(-0.13 - 0.3 * up, 1.027 + 0.53 * up, 0.358 - 0.15 * up);
  doing.left = left.set(0.175, 1.12, 0.338);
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
function guide(body: Body, hand: Hand, tool: Node, radius: number, palmUp?: Vec3) {
  const axis = V(0, 1, 0), direction = new Vec3(), inverse = new Quat(), rotation = new Quat();
  return (x: number, y: number, z: number): void => {
    const joint = hand.vis.parent!;
    body.root.getWorldQuaternion(rotation);
    joint.getWorldQuaternion(inverse).invert();
    direction.set(x, y, z).normalize();
    tool.quaternion.setFromUnitVectors(axis, direction).premultiply(rotation).premultiply(inverse);
    // A forearm nearly parallel to a tool gives no stable reference for the palm.
    const up = palmUp && aim.copy(palmUp).applyQuaternion(rotation);
    hold(hand, direction.applyQuaternion(rotation), radius, up);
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
  for (const share of [0, 1]) bent(node, [at(share), V(0, share ? high + 0.09 : -0.03, -0.155)], 0.012, mats.leather, 3, 6);
  bent(node, [at(0), at(1)], 0.0028, mats.sack, 1, 4);
  put(node, shapes.cylinder(0.022, 0.022, 0.13, 9), mats.leather, 0, 0.03 + high / 2, 0);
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
  const point = guide(body, body.hands.R, sword, 0.016, V(1, 0, 0));
  const brace = guide(body, body.hands.L, handle, 0.017);
  const grip = new Vec3(), towards = new Vec3(), target = new Vec3(), guard = new Vec3();
  return {
    shield,
    block(tilt: number) { brace(0, 1, tilt); },
    strike(other: Node, wind: number, cut: number, side: number, kick: number, line = 0, release = 0) {
      other.localToWorld(target.set(0, 0, 0.078));
      body.root.worldToLocal(target);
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
        point(guard.x - kick * side * 0.14, guard.y + kick * 0.33, guard.z);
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
    return (_t, speed) => {
      align(0, 1, 0);
      const grip = body.root.worldToLocal(held.getWorldPosition(aim));
      shaft.position.y = 0.09 * Math.min(speed, 1) - grip.y;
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
    const work = tongsOf(tongs, mats);
    const strike = guide(body, hands.R, hammerGrip, 0.015), pinch = guide(body, hands.L, tongs, 0.014);
    return (_t, _speed, deed, _dt, { action }) => {
      hammerGrip.visible = deed === 'hammer' || action === 'weigh' || action === 'tongs';
      tongs.visible = deed === 'hammer' || action === 'tongs' || action === 'temper';
      const h = body.root.worldToLocal(j.handR.getWorldPosition(aim)).y;
      const lift = Math.min(1, Math.max(0, (h - 1.027) / 0.53));
      if (hammerGrip.visible) strike(0.35 - 0.86 * lift, -0.732 + 1.732 * lift, 1 - 0.9 * lift);
      // (across to the anvil from her side, the wrist straight behind them)
      if (tongs.visible) {
        pinch(-0.45, -0.67, 0.59);
        work.settle(body.root, deed === 'hammer' && action !== 'temper');
      }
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
    const write = guide(body, hands.R, quill, 0.004);
    const leaf = turningLeaf(body.root, mats, inside ? 0.295 : 0.246, inside ? 0.41 : 0.35);
    const scale = body.root.scale.y;
    leaf.position.set(0, (inside ? 0.926 : 0.933) / scale, (inside ? 0.7 : 0.64) / scale);
    const ink = V(-0.37, 0.963, 0.61).multiplyScalar(1 / scale), nib = new Vec3();
    const pen: Carry = (_t, _speed, deed, _dt, { action, u }) => {
      quill.visible = deed === 'ledger' || action === 'dip' || action === 'read' || (inside && action === 'inspect');
      leaf.visible = action === 'turnPage';
      if (leaf.visible) leaf.rotation.z = u * Math.PI;
      if (quill.visible) {
        if (action === 'dip') {
          for (let pass = 0; pass < 3; pass++) {
            body.root.worldToLocal(quill.getWorldPosition(nib)).sub(ink);
            write(-nib.x, -nib.y, -nib.z);
          }
        } else if (action === 'inspect') write(0.25, 0.94, 0.25);
        else write(0.35, -1, 0.39);
      }
    };
    if (id === 'chronicler') return pen;
    const stamp = gripped(j.handR, hands.R, 0.017, 0.2);
    stamp.name = 'signet';
    put(stamp, shapes.cylinder(0.017, 0.018, 0.142, 10), mats.timber);
    put(stamp, shapes.sphere(0.024, 10, 7), mats.leather, 0, -0.073);
    put(stamp, shapes.cylinder(0.03, 0.023, 0.024, 12), mats.gold, 0, 0.072);
    const seal = guide(body, hands.R, stamp, 0.017, V(1, 0, 0));
    const inspect = keyRing(body, mats, false);
    return (t, speed, deed, dt, routine) => {
      pen(t, speed, deed, dt, routine);
      stamp.visible = routine.action === 'stamp';
      if (stamp.visible) seal(0.03, -1, 0.14);
      inspect(t, speed, deed, dt, routine);
    };
  } else if (id === 'quartermaster') {
    // (the sword he's at, held across him by its hilt)
    const sword = gripped(j.handL, hands.L, 0.014, 1.2, 1.1);
    put(sword, shapes.box(0.04, 0.72, 0.008), mats.steel, 0, 0.46, 0);
    put(sword, shapes.box(0.19, 0.024, 0.026), mats.iron, 0, 0.09, 0);
    put(sword, shapes.cylinder(0.014, 0.014, 0.15, 8), mats.leather);
    put(sword, shapes.sphere(0.022, 10, 8), mats.iron, 0, -0.09, 0);
    fittings(sword);
    const cloth = put(j.handR, shapes.sphere(0.055, 10, 8).scale(1.2, 0.74, 1), mats.canvas, 0, -0.1, -0.03);
    cloth.name = 'oiling cloth';
    sword.name = 'polished sword';
    const lay = guide(body, hands.L, sword, 0.014);
    const at = new Vec3(), hilt = new Vec3();
    let working = 0;
    return (_t, _speed, deed, dt, { action, u }) => {
      cloth.visible = action === 'hone' || action === 'polish';
      sword.visible = action !== 'warm';
      if (!sword.visible) return;
      if (action === 'weigh' || action === 'sight') {
        const tilt = Math.sin(TAU * u) * (action === 'weigh' ? 0.32 : 0.08);
        lay(-0.32, tilt, 1);
        return;
      }
      working = damp(working, deed === 'polish' ? 1 : 0, 12, dt);
      for (let pass = 0; pass < 2; pass++) {
        body.root.worldToLocal(sword.getWorldPosition(hilt));
        body.root.worldToLocal(cloth.getWorldPosition(at)).sub(hilt).normalize();
        lay(at.x * working + 0.28 * (1 - working), at.y * working - 0.86 * (1 - working), at.z * working + 0.46 * (1 - working));
      }
    };
  } else if (id === 'page') {
    const jug = gripped(j.handL, hands.L, 0.013, Math.PI / 2 + 0.05);
    pitcher(jug, mats);
    fittings(jug);
    const cloth = napkin(body, mats);
    const stream = put(body.root, shapes.cylinder(0.009, 0.006, 1, 6), mats.water);
    stream.name = 'pouring water';
    stream.visible = false;
    stream.castShadow = false;
    const lip = new Vec3(), water = new Vec3(), up = V(0, 1, 0);
    const level = guide(body, hands.L, jug, 0.013);
    jug.name = 'serving pitcher';
    let tilt = 0;
    return (_t, _speed, deed, dt, { action }) => {
      jug.visible = !upper || action === 'toast';
      stream.visible = false;
      cloth(jug.visible);
      if (!jug.visible) { tilt = 0; return; }
      const lift = body.root.worldToLocal(j.handL.getWorldPosition(aim)).y - 1.12;
      tilt = damp(tilt, deed === 'lay' ? 1.24 * Math.max(0, Math.min(1, lift / 0.12)) : 0, 13, dt);
      level(0, Math.cos(tilt), Math.sin(tilt));
      if (deed !== 'lay' || tilt < 0.93) return;
      const [x, z] = body.root.position.x < 0 ? KEEP_PLACES.tableWest : KEEP_PLACES.tableEast;
      jug.localToWorld(lip.set(0, 0.13, 0.16));
      water.set(x - SERVING_CUP.x, SERVING_CUP.level, z + SERVING_CUP.z);
      if (Math.hypot(lip.x - water.x, lip.z - water.z) > SERVING_CUP.radius) return;
      body.root.worldToLocal(lip);
      body.root.worldToLocal(water);
      stream.visible = true;
      stream.position.copy(lip).lerp(water, 0.5);
      const radius = Math.min(1, (tilt - 0.93) * 6 + 0.2);
      stream.scale.set(radius, lip.distanceTo(water), radius);
      stream.quaternion.setFromUnitVectors(up, lip.sub(water).normalize());
    };
  } else if (id === 'stablehand') {
    const brush = gripped(j.handR, hands.R, 0.016, 1.5);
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
    morsel.position.set(0, -0.09, -0.041);
    morsel.name = 'oats';
    put(morsel, shapes.sphere(1, 9, 6).scale(0.029, 0.034, 0.017), mats.straw, 0, 0, 0.007);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = Math.sqrt(i / 16);
      const grain = shapes.sphere(1, 5, 3).scale(0.004, 0.008, 0.004).rotateZ(a);
      put(morsel, grain, mats.straw, 0.026 * r * Math.sin(a), 0.031 * r * Math.cos(a), -0.01 + 0.012 * r * r);
    }
    fittings(morsel);
    const pad = put(j.handL, shapes.roundedBox(0.119, 0.132, 0.033, 2, 0.01), mats.leather, 0, -0.084, -0.038);
    pad.name = 'grooming pad';
    const comb = guide(body, hands.R, brush, 0.016);
    return (_t, _speed, deed, _dt, { action, u }) => {
      morsel.visible = action === 'feed' && u < 0.74;
      if (morsel.visible) morsel.scale.setScalar(Math.min(1, (0.74 - u) * 5));
      pad.visible = action === 'brush';
      brush.visible = deed === 'groom' || action === 'brush' || action === 'inspect';
      if (pad.visible) padGrip(hands.L, pad);
      if (action === 'groom' || pad.visible) brushGrip(hands.R, brush);
      else if (brush.visible) comb(action === 'inspect' ? 0.56 : 0, 1, -0.2);
    };
  } else if (id === 'cook') {
    const ladle = gripped(j.handR, hands.R, 0.013, 0.3);
    ladle.name = 'cook ladle';
    put(ladle, shapes.cylinder(0.011, 0.013, 0.71, 8), mats.planks, 0, 0.26, 0);
    put(ladle, shapes.sphere(0.05, 12, 8), mats.planks, 0, 0.61, 0).scale.y = 0.6;
    const rolling = inside ? rollingPin(body, mats) : undefined;
    const stir = guide(body, hands.R, ladle, 0.013);
    let working = 0;
    return (_t, _speed, deed, dt, { action, u }) => {
      rolling?.(action === 'roll', u);
      const skim = action === 'sample' ? Math.sin(Math.PI * u) : 0;
      ladle.visible = deed === 'stir' || action === 'sample';
      working = damp(working, ladle.visible ? 1 : 0, 9, dt);
      if (ladle.visible) stir(-0.46 + 0.57 * working, -1 + 0.44 * skim, 0.12 + (inside ? 1.23 : 0.59) * working);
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
    const both = [hands.L, hands.R], held = [new Vec3(), new Vec3()], axis = new Vec3();
    const across = new Vec3(), over = new Vec3(), ahead = new Vec3(), lie = new Mat4();
    const settle = (): void => {
      held.forEach((at, i) => body.root.worldToLocal(palms[i].getWorldPosition(at)));
      across.subVectors(held[0], held[1]);
      const half = Math.min(HANDLE * 0.9, across.length() / 2), reach = Math.sqrt(HANDLE ** 2 - half ** 2);
      across.normalize();
      over.crossVectors(ahead.set(0, 0, 1), across).normalize();
      ahead.crossVectors(across, over);
      shears.quaternion.setFromRotationMatrix(lie.makeBasis(across, over, ahead));
      shears.position.lerpVectors(held[0], held[1], 0.5).addScaledVector(ahead, reach);
      both.forEach((hand, i) => {
        const angle = (i ? 1 : -1) * Math.atan2(half, reach);
        blades[i].rotation.y = angle;
        axis.set(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(shears.quaternion).transformDirection(body.root.matrixWorld);
        // (from over the handle, never by the forearm's own line: near the handle's, that turned the fist over)
        hold(hand, axis, 0.014, aim.set(i ? -0.25 : 0.25, 0.8, -0.5).transformDirection(body.root.matrixWorld));
        seatHeld(hand, palms[i], 0.014);
      });
    };
    // (the palms turn with the handles and the handles with the palms: twice is settled)
    return () => { settle(); settle(); };
  } else if (id === 'falconer') {
    put(j.elbowL, shapes.cylinder(0.062, 0.05, 0.2, 14), mats.leather, 0, -0.17, 0);
    put(j.elbowL, shapes.torus(0.061, 0.006, 6, 18).rotateX(Math.PI / 2), mats.leather, 0, -0.07, 0);
    FIST.held = true;
    return () => {
      // (on the gauntlet's cuff, behind the knuckles)
      j.elbowL.localToWorld(FIST.at.set(0, -0.2, 0));
      FIST.at.y += 0.052;
      FIST.facing = body.root.rotation.y;
      // (shut under her, whatever the hand was opened for)
      if (!bearsFalcon()) return;
      poseHand(hands.L, 1.15, 0);
    };
  } else if (id === 'carrier') return yoke(body, mats);
  return null;
}

/** Only one ring per uniform. The gate sergeant inspects two different objects. */
function keyRing(body: Body, mats: CastleMats, gate: boolean): Carry {
  const { j, hands } = body;
  const keys = new Node();
  keys.name = 'warded keys';
  keys.position.set(0.168, 1.002 - j.P.hipY, 0.144);
  j.hips.add(keys);
  put(keys, shapes.torus(0.035, 0.004, 5, 16), mats.steel);
  for (let k = -2; k <= 2; k++) {
    const a = k * 0.31;
    put(keys, shapes.torus(0.009, 0.0025, 4, 8).rotateY(Math.PI / 2).translate(0, -0.034, 0).rotateZ(a), mats.gold);
    put(keys, shapes.box(0.006, 0.062, 0.005).translate(0, -0.073, 0).rotateZ(a), mats.steel);
    put(keys, shapes.box(0.015, 0.012, 0.005).translate(0.005, -0.099, 0).rotateZ(a), mats.gold);
  }
  fittings(keys);
  const belt = keys.position.clone(), offered = new Vec3();
  const token = gate ? put(hands.R.vis, shapes.cylinder(0.025, 0.025, 0.006, 10).rotateX(Math.PI / 2),
    mats.gold, 0, -0.088, -0.036) : null;
  const hand = gate ? hands.R : hands.L;
  return (t, _speed, _deed, _dt, { action, reach, u }) => {
    const checking = action === 'inspect';
    const coin = checking && gate && reach < -0.2;
    if (token) token.visible = coin;
    keys.position.copy(belt);
    keys.rotation.z = 0;
    if (!checking) return;
    const lifted = Math.min(1, Math.sin(Math.PI * u) * 2.9);
    poseHand(hand, coin ? 0.47 : 0.3 + 0.34 * lifted, 0.1);
    if (coin) return;
    hand.vis.localToWorld(offered.set(0, -0.121, -0.028));
    keys.position.lerp(j.hips.worldToLocal(offered), lifted);
    keys.rotation.z = Math.sin(t * 6) * 0.16 * lifted;
  };
}

/** A maple roller. Each hand closes around its own end, then the axle is fitted
 *  through the two grips. The barrel turns by the distance rolled on the board. */
function rollingPin(body: Body, mats: CastleMats) {
  const axle = new Node();
  axle.name = 'rolling pin';
  body.root.add(axle);
  put(axle, shapes.cylinder(0.015, 0.015, 0.51, 10), mats.planks);
  const drum = put(axle, shapes.cylinder(0.042, 0.042, 0.304, 16), mats.timber);
  for (const side of [-1, 1]) put(axle, shapes.cylinder(0.034, 0.034, 0.01, 12), mats.gold, 0, side * 0.153);
  fittings(axle);
  const left = new Vec3(), right = new Vec3(), axis = V(1, 0, 0), up = V(0, 1, 0), world = new Vec3();
  return (rolling: boolean, phase: number) => {
    axle.visible = rolling;
    if (!rolling) return;
    for (let pass = 0; pass < 2; pass++) {
      world.copy(axis).transformDirection(body.root.matrixWorld);
      for (const hand of [body.hands.L, body.hands.R]) {
        hold(hand, world, 0.015);
        const at = hand.s > 0 ? left : right;
        body.root.worldToLocal(hand.vis.localToWorld(fistAxisLocal(hand, 0.015, at)));
      }
      axis.subVectors(left, right).normalize();
    }
    axle.position.lerpVectors(left, right, 0.5);
    axle.quaternion.setFromUnitVectors(up, axis);
    drum.rotation.y = -0.092 * Math.sin(phase * TAU * 2) / 0.042;
  };
}
