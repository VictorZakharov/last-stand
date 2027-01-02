// The lead and case both have real handles. The same hand that hangs
// the lead on the saddle pin is free to take the second end of the bar.
import { InstancedMesh, LitMaterial, Mat4, Node, Quat, Vec3 } from '../engine/api/index.ts';
import { cylinder, sphere, torus } from '../engine/api/shapes/index.ts';
import { clampAnkle } from '../entities/models/anatomy';
import { donkeySteps, jointAt, type Donkey } from '../entities/models/donkey';
import { tugFit } from '../entities/models/donkeyHitch';
import { askDonkey } from '../entities/models/donkeyParts';
import { reachArm, rollOntoToe } from '../entities/models/rig';
import { clamp, smooth } from '../util';
import { folkSteps, readyFolk, type Body, type Doing } from './castle/folk';
import { add, block, pole } from './castle/kit';
import { CASTLE_BOOT } from './castle/limbwear';
import { SUPPLY_POST } from './castle/outfit';
import { HANDLE_RADIUS } from './castle/porterCargo';
import { porterFooting } from './castle/porterFooting';
import { grasp, porterGrip } from './castle/porterGrip';
import type { CourierMark } from './homeCourierMarks.ts';
import { homeCourierPath } from './homeCourierPath.ts';
import { movesInShadows } from './props';
import { keepApart, mergeRoom } from './rooms';

export { courierMark, courierDropMark, type CourierMark } from './homeCourierMarks.ts';

export interface CourierPose {
  worker: CourierMark;
  donkey: CourierMark;
  /** Bottom centre of the parcel on the floor. */
  drop: CourierMark;
  /** 1 in hand, 0 hung on the saddle. Release here before taking the parcel. */
  lead: number;
  /** 0 open, 1 both hands closed. Keep closed from lift through touchdown. */
  grip: number;
  /** From the rack to the walking height. */
  carry: number;
  /** From walking height down to the floor. */
  placed: number;
  kind?: 'curio' | 'furniture';
  look?: Vec3 | null;
}

export interface CourierModels {
  worker: Node;
  donkey: Node;
  legs: Donkey['legs'];
  box: Node;
  update(dt: number, state: CourierPose): void;
}

const ease = (x: number) => smooth(clamp(x, 0, 1));
const V = (x = 0, y = 0, z = 0) => new Vec3(x, y, z);
const UP = V(0, 1, 0);
const ink = { tunic: 0x255461, sleeve: 0x9d592e, hose: 0x3e3332, hat: 0xb64728 };
// Drop the outer ends of the bar. A level grip forced both forearms
// past full pronation while easing the case onto the floor.
const handleY = 0.34, sweep = 0.011, rake = -0.039;

function materials() {
  const mat = (color: number) => new LitMaterial({ color, roughness: 0.82 });
  return {
    leather: mat(0x532e20), ash: mat(0xb57942), oak: mat(0x88522e), cord: mat(0xc29a63),
    brass: new LitMaterial({ color: 0xc69845, roughness: 0.39, metalness: 0.58 }),
    cloth: mat(ink.tunic), wool: mat(0x873124), wax: mat(0xb93119), paper: mat(0xe7d19a),
  };
}
type Materials = ReturnType<typeof materials>;

/** One crate, never swapped between copies. The straps cradle the boards
 * from below and rise to the ends of a shallow yoke over the lid. */
function parcel(m: Materials) {
  const box = new Node(), wood = new Node();
  box.name = 'Courier parcel';
  box.add(wood);
  block(wood, 0.38, 0.206, 0.272, 0, 0.008, 0, m.oak);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      block(wood, 0.38, 0.06, 0.008, 0, 0.015 + i * 0.063, sign * 0.14, i === 1 ? m.oak : m.ash);
    }
    for (const y of [0.006, 0.197]) {
      block(wood, 0.386, 0.019, 0.012, 0, y, sign * 0.14, m.leather);
    }
    block(wood, 0.026, 0.008, 0.298, sign * 0.162, 0, 0, m.leather);
    for (const edge of [-1, 1]) {
      block(wood, 0.026, 0.209, 0.008, sign * 0.162, 0.006, edge * 0.148, m.leather);
      for (const y of [0.02, 0.204]) {
        add(wood, sphere(0.006, 7, 4), m.brass, sign * 0.162, y, edge * 0.152);
      }
      pole(wood, V(sign * 0.162, 0.21, edge * 0.146), V(sign * 0.179, handleY + 0.88 * rake, 0.88 * sweep), 0.009, m.leather);
    }
  }
  for (let i = -1; i <= 1; i++) {
    block(wood, 0.384, 0.009, 0.092, 0, 0.213, i * 0.095, i ? m.ash : m.oak);
  }
  const bill = new Node();
  wood.add(bill);
  bill.position.set(0.012, 0.103, 0.147);
  bill.rotation.z = -0.075;
  block(bill, 0.109, 0.103, 0.003, 0, -0.052, 0, m.paper);
  for (const y of [0.025, 0.012, 0]) block(bill, 0.057 + y, 0.003, 0.002, -0.004, y, 0.002, m.oak);
  add(bill, cylinder(0.016, 0.017, 0.006, 12).rotateX(Math.PI / 2), m.wax, 0.022, -0.024, 0.005);
  const wrap = new Node();
  wrap.name = 'Padded curio wrap';
  for (const x of [-0.097, 0.097]) {
    block(wrap, 0.049, 0.007, 0.289, x, 0.221, 0, m.wool);
    for (const z of [-0.147, 0.147]) {
      block(wrap, 0.049, 0.208, 0.005, x, 0.016, z, m.wool);
      block(wrap, 0.051, 0.016, 0.007, x, 0.145, z, m.brass);
    }
  }
  function handle(sign: number) {
    const grip = pole(box, V(sign * 0.02, handleY - rake, -sweep), V(sign * 0.192, handleY + rake, sweep), HANDLE_RADIUS, m.ash, 12);
    grip.name = sign === 1 ? 'Courier left grip' : 'Courier right grip';
    add(wood, cylinder(0.02, 0.02, 0.021, 10), m.brass, sign * 0.181, handleY + 0.89 * rake, 0.89 * sweep)
      .quaternion.copy(grip.quaternion);
    return grip;
  }
  const handles = { L: handle(1), R: handle(-1) };
  add(wood, cylinder(0.019, 0.019, 0.05, 10).rotateZ(Math.PI / 2), m.leather, 0, handleY - rake, -sweep);
  mergeRoom(wood);
  mergeRoom(wrap);
  box.add(wrap);
  return { box, handles, wrap };
}

/** A pair of light side racks hung from the donkey's existing shaft
 * loops. Opposite the parcel are a bedroll and the courier's saddlebag. */
function pack(animal: Donkey, m: Materials) {
  const harness = new Node(), trunk = animal.bone('body'), eye = tugFit();
  harness.name = 'Courier panniers';
  const floor = 0.78, centre = 0.478, fore = -0.065;
  const tray = new Node(), pin = new Node();
  tray.name = 'Courier tray';
  tray.position.set(centre, floor, fore);
  tray.rotation.y = -Math.PI / 2;
  pin.name = 'Lead pin';
  pin.position.set(0.355, 1.005, 0.31);
  pin.rotation.y = tray.rotation.y;
  for (const s of [-1, 1]) {
    pole(harness, V(s * eye.x, eye.y, -0.29), V(s * eye.x, eye.y, 0.195), 0.021, m.ash);
    for (const z of [-0.24, 0.126]) {
      pole(harness, V(s * eye.x, eye.y, z), V(s * (centre + 0.139), floor - 0.03, z), 0.019, m.oak);
      const cheek = V(s * 0.232, 0.977, z), arch = V(s * 0.125, 1.045, z);
      pole(harness, V(s * eye.x, eye.y, z), cheek, 0.018, m.leather);
      pole(harness, cheek, arch, 0.018, m.leather);
      pole(harness, arch, V(0, 1.077, z), 0.018, m.leather);
      add(harness, sphere(0.019, 8, 5), m.brass, cheek.x, cheek.y, cheek.z);
    }
    block(harness, 0.322, 0.022, 0.447, s * centre, floor - 0.022, fore, m.oak);
    for (const z of [-0.281, 0.151]) block(harness, 0.322, 0.045, 0.014, s * centre, floor, z, m.ash);
    for (const x of [0.318, 0.637]) block(harness, 0.012, 0.037, 0.434, s * x, floor, fore, m.ash);
  }
  block(harness, 0.247, 0.151, 0.368, -centre, floor, fore, m.leather);
  block(harness, 0.252, 0.062, 0.377, -centre, floor + 0.103, fore, m.oak);
  add(harness, cylinder(0.082, 0.082, 0.399, 16).rotateX(Math.PI / 2), m.cloth, -centre, floor + 0.243, fore);
  for (const z of [-0.19, 0.06]) {
    add(harness, cylinder(0.087, 0.087, 0.032, 16).rotateX(Math.PI / 2), m.leather, -centre, floor + 0.243, z);
    block(harness, 0.01, 0.223, 0.033, -centre - 0.127, floor + 0.018, z, m.leather);
    block(harness, 0.012, 0.035, 0.036, -centre - 0.137, floor + 0.09, z, m.brass);
  }
  // The leather lead grip sits in the brass forks beyond the front lip.
  pole(harness, V(eye.x, eye.y, eye.z), V(0.355, 0.946, 0.31), 0.016, m.leather);
  pole(harness, V(0.355, 0.946, 0.22), V(0.355, 0.946, 0.4), 0.011, m.brass);
  for (const z of [0.235, 0.385]) {
    pole(harness, V(0.355, 0.946, z), V(0.355, 0.983, z), 0.009, m.brass);
    add(harness, torus(0.022, 0.006, 6, 10, Math.PI), m.brass, 0.355, 1.005, z).rotation.z = Math.PI;
  }
  mergeRoom(harness);
  harness.add(tray, pin);
  harness.position.y = -jointAt('body')[1];
  trunk.add(harness);
  return { tray, pin };
}

/** The wooden toggle stays in the right fist until its ends settle on
 * both hooks. There is no free end left stretched across his work. */
function halter(animal: Donkey, pin: Node, body: Body, m: Materials) {
  const donkey = animal.root, head = animal.bone('head');
  const toggle = new Node();
  toggle.name = 'Courier lead';
  const grip = pole(toggle, V(0.09, 0, 0), V(-0.09, 0, 0), HANDLE_RADIUS, m.leather, 12);
  grip.name = 'Courier rein grip';
  const knot = add(toggle, sphere(0.021, 10, 6), m.cord, 0.099, 0, 0);
  add(toggle, sphere(0.021, 10, 6), m.brass, -0.099, 0, 0);
  const count = 12;
  const rope = new InstancedMesh(cylinder(0.009, 0.009, 1, 7), m.cord, count);
  rope.name = 'Courier bridle rope';
  rope.frustumCulled = false;
  donkey.add(toggle, rope);
  const hand = grasp(body, body.hands.R);
  const from = V(), to = V(), next = V(), last = V(), mid = V(), along = V(), scale = V(1, 1, 1);
  const q = new Quat(), inverse = new Quat(), matrix = new Mat4();
  return (lead: number, t: number) => {
    const lift = ease((lead - 0.46) / 0.54);
    donkey.worldToLocal(pin.getWorldPosition(toggle.position));
    donkey.getWorldQuaternion(inverse).invert();
    pin.getWorldQuaternion(toggle.quaternion).premultiply(inverse);
    if (lift) {
      const step = body.gait.amt;
      const target = to.set(-0.248, 1.078 + 0.012 * Math.sin(2.7 * t), 0.225 + 0.033 * step * Math.sin(4.7 * t));
      donkey.worldToLocal(body.root.localToWorld(target));
      toggle.position.lerp(target, lift);
      toggle.position.y += 0.085 * Math.sin(lift * Math.PI);
      body.root.getWorldQuaternion(q).premultiply(inverse);
      toggle.quaternion.slerp(q, lift);
    }
    if (lead) hand.take(grip, Math.min(1, lead / 0.46), false);
    // Leave the ring vertically before curving around the animal's
    // cheek. The forward part of the line hangs well clear of its legs.
    donkey.worldToLocal(head.localToWorld(from.copy(animal.lead)));
    donkey.worldToLocal(knot.getWorldPosition(to));
    const span = from.distanceTo(to);
    const sag = Math.max(0.058, 0.22 - 0.12 * span);
    last.copy(from);
    for (let i = 1; i <= count; i++) {
      const u = i / count, curve = 4 * u * (1 - u);
      next.lerpVectors(from, to, u);
      next.y -= curve * sag;
      next.x += curve * (0.037 + 0.12 * ease((from.z - to.z) / 0.48));
      mid.lerpVectors(last, next, 0.5);
      scale.y = along.subVectors(next, last).length() + 0.003;
      q.setFromUnitVectors(UP, along.normalize());
      rope.setMatrixAt(i - 1, matrix.compose(mid, q, scale));
      last.copy(next);
    }
    rope.instanceMatrix.needsUpdate = true;
  };
}

/** Lower the load by sitting back over the heels, then roll onto the
 * balls of the feet. Preserve both foot plants from the last step. */
function lower(body: Body) {
  const { j } = body, pole = V(), foot = V(), before = new Quat(), inverse = new Quat();
  return (amount: number) => {
    if (!amount) return;
    const drop = 0.456 * amount, back = 0.181 * amount;
    j.body.position.y -= drop;
    j.body.position.z -= back;
    j.spine.rotation.x += 0.78 * amount;
    j.chest.rotation.x += 0.37 * amount;
    j.neck.rotation.x -= 0.38 * amount;
    j.head.rotation.x -= 0.34 * amount;
    for (const side of ['L', 'R'] as const) {
      const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
      ankle.getWorldQuaternion(before);
      j.root.worldToLocal(ankle.getWorldPosition(foot));
      foot.y += drop;
      foot.z += back;
      j.hips.worldToLocal(j.root.localToWorld(foot));
      pole.set((side === 'L' ? 1 : -1) * amount * 0.26, 0, 1);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, foot, pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(inverse).invert().multiply(before));
      rollOntoToe(j, side, 0.39 * ease((amount - 0.21) / 0.79), CASTLE_BOOT);
    }
  };
}

/** Let the pelvis follow the planted leg through the end of a long
 * stride or across a tight bend, without dragging either boot around. */
function balance({ j }: Body) {
  const left = V(), right = V(), tilt = new Quat(), roll = new Quat();
  const x = V(1, 0, 0), z = V(0, 0, 1);
  return () => {
    left.set(0, -1, 0).applyQuaternion(j.thighL.quaternion);
    right.set(0, -1, 0).applyQuaternion(j.thighR.quaternion);
    const pitch = Math.max(0, -0.46 - Math.min(Math.atan2(left.z, -left.y), Math.atan2(right.z, -right.y)));
    const side = Math.max(0, Math.atan2(right.x, -right.y) - 0.46) - Math.max(0, Math.atan2(-left.x, -left.y) - 0.46);
    if (!pitch && !side) return;
    tilt.setFromAxisAngle(x, Math.min(pitch, 0.34)).multiply(roll.setFromAxisAngle(z, clamp(side, -0.22, 0.22)));
    j.hips.quaternion.multiply(tilt);
    tilt.invert();
    j.spine.quaternion.premultiply(tilt);
    j.thighL.quaternion.premultiply(tilt);
    j.thighR.quaternion.premultiply(tilt);
  };
}

// Walk the two stone treads and threshold in either direction. The grid
// between steps is smooth and too low for the boot crossing each edge.
const sill = homeCourierPath.toDoor.at(homeCourierPath.toDoor.length - 1.15);
const insideX = Math.sin(sill.yaw), insideZ = Math.cos(sill.yaw);
// The stone fronts stand 0.82 and 0.529 m out from the wall, the
// threshold 0.243 m. A boot on each tread sits midway between them.
const tread = 0.289;
function level(i: number) {
  return i < 1 ? 0 : i === 1 ? 0.25 : i === 2 ? 0.495 : i === 3 ? 0.71 : 0.66;
}

function doorstep({ j }: Body) {
  const ankleAt = V(), aim = V(), pole = V(), toe = V();
  const up = new Quat(), sole = new Quat(), soleInverse = new Quat();
  let phase = 0, blend = 0;
  function floor(w: CourierMark, outside: boolean) {
    const dx = sill.x - w.x, dz = sill.z - w.z;
    const out = dx * insideX + dz * insideZ;
    blend = 0;
    if (!outside || out > 1.66 || out < -1.65 || Math.abs(dx * insideZ - dz * insideX) > 0.51) return w.y;
    blend = ease((1.66 - out) / 0.5) * ease((out + 1.13) / 0.48);
    phase = (0.965 - out) / tread;
    const i = Math.floor(phase), t = phase - i;
    // Ease onto the first step and over the threshold. Keep moving
    // upwards between them.
    const slope = (i === 1 || i === 2 ? 1 - t : 0) - (i === 0 || i === 1 ? t : 0);
    return level(i) + (ease(t) + 0.8 * t * (1 - t) * slope) * (level(i + 1) - level(i));
  }
  function pose() {
    if (!blend) return;
    const ascent = Math.cos(j.root.rotation.y - sill.yaw) > 0 ? 1 : -1;
    const dip = blend * (-0.06 - 0.055 * ease((phase + 1) / 1.26) * ease((4.14 - phase) / 1.26) - j.body.position.y);
    j.body.position.y += dip;
    j.root.getWorldQuaternion(up);
    for (const side of ['L', 'R'] as const) {
      const ankle = j[`ankle${side}`], knee = j[`knee${side}`], thigh = j[`thigh${side}`];
      const parity = side === 'L' ? 0 : 1;
      const from = parity + 2 * Math.floor((phase - parity - 0.5) / 2);
      const time = clamp(phase - from - 0.5, 0, 1);
      // Raise the toe before moving it across the first edge and keep
      // the heel clear on the reverse journey. Each boot skips one step.
      const ahead = from < 0 ? ease(time / 0.95) : ease((time - 0.30) / 0.66);
      const rise = level(from + 1) - level(from), next = level(from + 2) - level(from + 1);
      // Settle onto the lower planks inside only once the whole boot
      // is past the raised threshold.
      const height = level(from) + Math.max(0, rise) * ease(time / 0.42)
        + Math.max(0, next) * ease(from < 0 ? time / 0.54 : (time - 0.32) / 0.37)
        + Math.min(0, rise, next) * ease((time - 0.86) / 0.14)
        + 0.042 * Math.sin(Math.PI * time) ** 2 + 0.012 * ease((time - 0.7) / 0.17) * ease((1 - time) / 0.13);
      const forward = (from + 2 * ahead - phase) * tread;
      const scale = j.root.scale.y;
      aim.set(side === 'L' ? 0.115 : -0.115, (height - j.root.position.y) / scale + CASTLE_BOOT.sole,
        forward * ascent / scale - (CASTLE_BOOT.toe - CASTLE_BOOT.heel) / 2);
      ankle.getWorldPosition(ankleAt);
      ankleAt.y -= dip * scale;
      ankleAt.lerp(j.root.localToWorld(aim), blend);
      ankle.getWorldQuaternion(sole).slerp(up, blend);
      // On a steep step the back heel comes up. Account for the
      // change in ankle angle without sliding the toe along the stone.
      toe.set(0, -CASTLE_BOOT.sole, CASTLE_BOOT.toe).multiplyScalar(scale).applyQuaternion(sole).add(ankleAt);
      for (let k = 0; k < 5; k++) {
        reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(aim.copy(ankleAt)), pole.set(0, 0, 1), -1);
        ankle.quaternion.copy(knee.getWorldQuaternion(soleInverse).invert().multiply(sole));
        if (!clampAnkle(ankle.quaternion, side === 'L', true)) break;
        ankle.localToWorld(aim.set(0, -CASTLE_BOOT.sole, CASTLE_BOOT.toe));
        if (aim.distanceToSquared(toe) < 0.000001) break;
        ankleAt.add(aim.subVectors(toe, aim));
      }
    }
  }
  return { floor, pose };
}

function mount(parent: Node, animal: Donkey, body: Body): CourierModels {
  const { root: donkey } = animal, { root: worker } = body;
  const m = materials(), stairs = doorstep(body);
  const { box, handles, wrap } = parcel(m);
  const { tray, pin } = pack(animal, m);
  const leadLine = halter(animal, pin, body, m);
  const hands = porterGrip(body), footing = porterFooting(body), crouch = lower(body), shift = balance(body);
  worker.name = 'Village courier';
  donkey.name = 'Courier donkey';
  parent.add(worker, donkey, box);
  for (const node of [worker, donkey, box]) {
    keepApart(node);
    node.traverse(part => { part.userData.noBake = true; });
    movesInShadows(node);
  }

  const handAt = V(), at = V(), eye = V(), forward = new Quat(), inverse = new Quat();
  const goal = { x: 0, z: 0 };
  const doing: Doing = { speed: 0, goal, lean: 0, turn: 0, left: null, right: null, look: null };
  const animalPose = { speed: 0, bend: 0, led: 0, graze: 0, look: null };
  let first = true, t = 0, visible = false;

  function locate(state: CourierPose, carry: number, placed: number) {
    const { drop } = state;
    wrap.visible = state.kind === 'curio';
    parent.worldToLocal(tray.getWorldPosition(box.position));
    parent.getWorldQuaternion(inverse).invert();
    tray.getWorldQuaternion(box.quaternion).premultiply(inverse);
    if (carry) {
      // The case stays above the lip until it has actually cleared the
      // rack. Its initial lift and its set-down end are both level.
      const step = body.gait.amt;
      worker.localToWorld(handAt.set(0.011 * step * Math.sin(3.6 * t), 0, 0.428));
      parent.worldToLocal(handAt);
      const near = donkey.visible ? ease(1 - (Math.hypot(handAt.x - box.position.x, handAt.z - box.position.z) - 0.4) / 0.38) : 0;
      handAt.y = worker.position.y + 0.706 + 0.151 * near + 0.011 * step * Math.sin(7.2 * t);
      box.position.lerp(handAt, ease((carry - 0.24) / 0.76));
      box.position.y += 0.085 * Math.sin(carry * Math.PI);
      box.quaternion.slerp(worker.quaternion, carry);
    }
    if (placed) {
      // Extend the arms before the knees come forward. At half height
      // the buckles pass in front of both knees on the way to the floor.
      const height = box.position.y;
      box.position.lerp(at.set(drop.x, drop.y, drop.z), ease(placed / 0.53));
      box.position.y = height + (drop.y - height) * placed;
      box.quaternion.slerp(forward.setFromAxisAngle(UP, drop.yaw), placed);
    }
  }

  function update(dt: number, state: CourierPose) {
    const { worker: w, donkey: d, lead, grip } = state;
    const frame = Math.max(dt, 0);
    t += frame;
    const dx = w.x - worker.position.x, dz = w.z - worker.position.z;
    const reset = first || Math.hypot(dx, dz) > Math.max(0.16, frame * 3.5);
    if (reset) body.gait.place();
    worker.position.set(w.x, stairs.floor(w, donkey.visible), w.z);
    worker.rotation.y = w.yaw;
    const pace = w.speed ?? 0;
    goal.x = reset || !frame ? pace * Math.sin(w.yaw) : dx / frame;
    goal.z = reset || !frame ? pace * Math.cos(w.yaw) : dz / frame;
    doing.speed = Math.max(pace, Math.hypot(goal.x, goal.z));

    if (donkey.visible) {
      const moved = Math.hypot(d.x - donkey.position.x, d.z - donkey.position.z);
      const anew = !visible || moved > Math.max(0.16, frame * 3.5);
      const turn = d.yaw - donkey.rotation.y;
      donkey.position.set(d.x, d.y, d.z);
      donkey.rotation.y = d.yaw;
      if (anew) animal.placed();
      animalPose.bend = anew || !frame ? 0 : clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.24 / frame, -0.31, 0.31);
      animalPose.speed = d.speed ?? (anew || !frame ? 0 : moved / frame);
      animalPose.led = lead;
      animal.pose(frame, animalPose);
    }
    visible = donkey.visible;
    const carry = ease(state.carry), placed = ease(state.placed);
    locate(state, carry, placed);
    const squat = (placed + 0.18 * Math.sin(placed * Math.PI)) * ease(grip / 0.59);
    const lifting = ease(grip / 0.63) * (1 - carry);
    const tying = Math.sin(lead * Math.PI);
    const angle = goal.x * Math.cos(w.yaw) - goal.z * Math.sin(w.yaw);
    doing.lean = 0.16 * lifting + 0.042 * grip + 0.11 * tying + 0.018 * doing.speed;
    doing.turn = -0.085 * tying + 0.075 * clamp(angle, -1, 1);
    // Glance down along the line occasionally on the walk. Leave his
    // eyes on the pin and handles during both changes of grip.
    const check = state.look ? 0 : lead * ease(doing.speed) * ease((Math.sin(0.82 * t - 1.3) - 0.66) / 0.32);
    doing.glance = 0.17 * clamp(angle, -1, 1) - 0.61 * check;
    doing.nod = 0.023 * Math.sin(2.2 * t) + 0.042 * grip + 0.23 * check;
    if (lifting || placed && grip) doing.look = box.localToWorld(eye.set(0, handleY, 0));
    else if (tying > 0.01) doing.look = pin.getWorldPosition(eye);
    else if (state.look) doing.look = parent.localToWorld(eye.copy(state.look));
    else doing.look = null;
    body.pose(frame, t, doing);
    shift();
    footing(frame, reset || !frame);
    stairs.pose();
    crouch(squat);
    hands.pose(grip ? handles : undefined, grip, carry, !placed);
    clampAnkle(body.j.ankleL.quaternion, true, true);
    clampAnkle(body.j.ankleR.quaternion, false, true);
    if (donkey.visible) leadLine(lead, t);
    first = false;
  }
  return { worker, donkey, legs: animal.legs, box, update };
}

export function* homeCourierModels(parent: Node): Generator<void | PromiseLike<unknown>, CourierModels, undefined> {
  yield Promise.all([askDonkey(), readyFolk('chronicler')]);
  const animal = yield* donkeySteps();
  const body = yield* folkSteps('chronicler', undefined, SUPPLY_POST, ink);
  body.head?.setHair([0.38, 0.19, 0.11]);
  yield;
  return mount(parent, animal, body);
}
