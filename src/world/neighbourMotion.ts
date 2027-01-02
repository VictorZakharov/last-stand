// Every action has a reason, a look, an approach and a release. The gait owns the joints unless
// a hand has a job. Targets are in the standing frame, scaled to meet furniture in world units.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { villageStride } from '../entities/models/villageStride';
import { plantByBed, riseFromBed } from './riseFromBed';
import { stroke } from './dogGreeting';
import { lookToward } from './housemate';
import { HANDLE, SOUP_X, soupZ, spoonPath, TAKE_SPOON } from './stew';
import { CLOTH_H, wipePhase } from './clothStroke';
import { fistAxisLocal, fistReach, fistTurn, hold, pinch, poseHand, roundSeat, wrapRound, type Hand, type Round } from '../entities/models/hands';
import { idle, reachArm, resetPose } from '../entities/models/rig';
import { restHands, sitPose } from '../entities/models/sit';
import { damp } from '../util';
import { G } from '../state';
import { groundHeight } from './ground';
import { WELL } from '../data/village';
import { FLOW, knotAt, LIP, PULL, fillReach } from './wellDraw';
import { PEOPLE } from '../data/neighbours';
import { BAR } from '../data/tavern';
import type { Neighbour } from './neighbourModel';
import { WORK_STEP, type Errand } from './neighbourDay';
import { LIFT_HOOP, NEEDLE_POINT, SEAM } from './embroidery';
import { WAX_START, WAX_STROKE, WAX_TOP, waxTravel } from './candleBench';
import { CAKE_HALF, CAKE_X, CAKE_Y, CAKE_Z, FIRST_BITE, LAST_BITE } from './honeyCake';
import { CLAY_RADIUS, THROW_BEAT, WHEEL_TOP, WHEEL_Z } from './potterWheel';
import { drawLinen, linenEdge, STAMP_RADIUS } from './dyeBlock';
import { GRIP_RADIUS, GRIP_X, LEVER, PIVOT_Y, PIVOT_Z, pressStroke } from './applePress';

const left = new Vec3(), right = new Vec3(), wanted = new Vec3(), dir = new Vec3();
const rim = new Vec3(), lips = new Vec3(), wrist = new Vec3(), goal = new Vec3(), local = new Vec3();
const poleL = new Vec3(0.38, -1, -0.27), poleR = new Vec3(-0.38, -1, -0.27);
const cupPole = new Vec3(-0.48, -1.52, 0.46);
const knuckles = new Vec3();
const freeHand = new Quat(), shoulder = new Quat(), elbow = new Quat();
// Palm up, fingers pointing away down the page. This half turn is its own inverse.
const underPage = new Quat().setFromAxisAngle(new Vec3(0, 1, -1).normalize(), Math.PI);
const needleHold = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), -Math.PI / 2);
const pencilSlant = 0.72;
const pencilSeat = new Quat().setFromAxisAngle(new Vec3(0, 0, 1), pencilSlant - Math.PI / 2);
const writingPalm = new Quat();
// Across the crook of the middle finger, between the opposing pads of finger and thumb.
function writingGrip(hand: Hand, biscuit = false) {
  const [index, middle, ring, little] = hand.f;
  function bend(d: Hand['thumb'], a: number, b: number, c: number) {
    d.j[0].rotation.set(a, 0, 0);
    d.j[1].rotation.set(b, 0, 0);
    d.j[2].rotation.set(c, 0, 0);
  }
  if (biscuit) {
    bend(index, 0.47, 1.433, 0.815);
    bend(hand.thumb, 1.211, -0.77, -1.089);
  } else {
    bend(index, 0.36, 1.38, 0.84);
    bend(hand.thumb, 1.366, -0.82, -1.16);
  }
  bend(middle, 0.67, 0.966, 0.73);
  bend(ring, 0.92, 1.15, 0.72);
  bend(little, 0.93, 1.23, 0.74);
}
const palmDown = new Quat().setFromAxisAngle(new Vec3(1, 0, 0), -Math.PI / 2);
// Palms face inwards, thumbs up, fingers forward. The turn of the pot
// carries the two hands round together as it starts.
const clayL = new Quat(-0.5, 0.5, -0.5, 0.5), clayR = new Quat(-0.5, -0.5, 0.5, 0.5);
const clay: Round = { radiusAt: () => clay.r + 0.001, r: CLAY_RADIUS, cy: -0.06, gap: 0.034 };
const clayTurn = new Quat();
// Bare fingers need the full thickness of the pad between the rod and
// the bones. Use the actual palm seat for both the reach and the curl.
const rod: Round = { radiusAt: () => rod.r + (rod.r > 0.017 ? 0.0011 : 0.002), r: 0, cy: -0.089, gap: 0.034 };
const rodTurn = new Quat();
export function rodSeat(hand: Hand, radius: number, out: Vec3) {
  rod.r = radius;
  return roundSeat(hand, rod, out);
}
const underHoop = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), -0.91).multiply(underPage);
const stitchPalm = new Quat(), stitchPin = new Vec3(), needleAxis = new Vec3(), pinOffset = new Vec3();
const smooth = (u: number) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
const pulse = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * smooth((d - t) / (d - c));

// Keep the relaxed wrist and all fifteen finger joints through the approach.
// Blending just the wrist used to close every finger in one frame.
const open = Array.from({ length: 16 }, () => new Quat());
function fingersAt(hand: Hand, amount: number, save: boolean) {
  if (amount >= 1) return;
  let i = 0;
  if (save) open[i++].copy(hand.vis.quaternion);
  else hand.vis.quaternion.slerp(open[i++], 1 - amount);
  for (let f = 0; f <= hand.f.length; f++) {
    const digit = hand.f[f] ?? hand.thumb;
    for (let k = 0; k < 3; k++) {
      const q = digit.j[k].quaternion;
      if (save) open[i++].copy(q);
      else q.slerp(open[i++], 1 - amount);
    }
  }
}

function reach(b: Neighbour, l: boolean, point: Vec3, weight: number, soft = 0.037) {
  if (!weight) return;
  const { j } = b, arm = l ? j.shoulderL : j.shoulderR, fore = l ? j.elbowL : j.elbowR;
  shoulder.copy(arm.quaternion);
  elbow.copy(fore.quaternion);
  j.root.localToWorld(wanted.copy(point));
  j.chest.worldToLocal(wanted);
  reachArm(arm, fore, j.P.upperL, j.P.foreL, wanted, l ? poleL : b.cup.visible ? cupPole : poleR, 1, soft);
  if (weight < 1) {
    arm.quaternion.slerp(shoulder, 1 - weight);
    fore.quaternion.slerp(elbow, 1 - weight);
  }
}

// The IK aims the wrist. Correct for the distance from the wrist to the centre of the closed fist.
function grip(b: Neighbour, l: boolean, axis: Vec3, radius: number, target: Vec3, w: number, up?: Vec3) {
  const { j } = b, hand = l ? b.left : b.right;
  for (let i = 0; ; i++) {
    hold(hand, axis, radius, up);
    j.root.worldToLocal(local.copy(hand.vis.localToWorld(fistAxisLocal(hand, radius, wanted))));
    if (!w || i === 3 || target.distanceTo(local) < 0.001) return local;
    j.root.worldToLocal((l ? j.handL : j.handR).getWorldPosition(wrist));
    wrist.addScaledVector(goal.copy(target).sub(local), w);
    reach(b, l, wrist, 1);
  }
}

export function moveNeighbour(body: Neighbour, e: Errand, dt: number, time: number, arrived: boolean, tool?: Node) {
  const { j, gait, pail, water, rag, cup, spoon, stream, bundle, note, pencil, cover } = body;
  const { root } = j, scale = root.scale.x;
  const { task, at: t, speed } = e;
  const cleaning = task === 'wipe' || task === 'scrub';
  const braced = cleaning || task === 'stir';
  const overCloth = task === 'wipe' && (e.id === 'mara' || e.id === 'pip');
  const y = groundHeight(e.x, e.z) + (e.lift ?? 0);
  root.position.set(e.x, y, e.z);
  root.rotation.y = e.facing;
  for (const item of [pail, rag, cup, spoon, stream, bundle, note, pencil, cover]) item.visible = false;
  body.sewing.work.visible = false;
  body.biscuit.root.visible = false;
  if (body.snacking && task !== 'snack') body.say({ open: 0, round: 0, smile: 0, brow: 0 });
  body.snacking = task === 'snack';
  const awake = task !== 'sleep' && (!e.bed || e.bed.t > 0.38);
  for (const eye of body.head.eyes) eye.visible = awake;
  if (body.drape) body.drape.mesh.visible = task !== 'sleep';
  for (const piece of body.headwear) piece.visible = !e.bareHead && task !== 'sleep' && !e.bed;
  if (e.bed) {
    body.pitch = body.lean = body.turn = body.gaze = body.attention = 0;
    riseFromBed(body, e.bed, dt, time);
    body.last.copy(root.position);
    return;
  }
  resetPose(j);
  if (arrived) {
    gait.place();
    body.velocity = body.angle = 0;
    body.pace = speed;
  }
  gait.advance(dt, speed);
  j.body.position.y = 0.03;
  gait.cycle();
  const phase = time + e.id.charCodeAt(0) * 0.53;
  idle(j, phase, 1 - gait.amt);
  const swing = gait.armSwing(), stride = gait.amt;
  const child = scale < 0.8;
  villageStride(j, gait, e.id, task === 'deliver' || task === 'carry');
  for (const s of [1, -1]) {
    const arm = s === 1 ? j.shoulderL : j.shoulderR;
    arm.rotation.z += s * (0.088 + 0.012 * Math.sin(phase * 2 + s));
  }
  const weight = smooth(Math.min(t, e.duration - t) / (task === 'stir' ? TAKE_SPOON : 0.67));
  const sewingTime = task === 'sew' ? Math.min(Math.max(0, e.duration - LIFT_HOOP * 2), Math.max(0, t - LIFT_HOOP)) : 0;
  const stitch = sewingTime % SEAM / SEAM;
  const pull = pulse(stitch, 0.18, 0.55, 0.61, 0.94);
  const beat = Math.sin(3.5 * t), slow = Math.sin(1.7 * t);
  const seat = task === 'sit' ? smooth(t / 1.15) : task === 'stretch' ? smooth((e.duration - t) / 1.25) : e.seat ? 1 : 0;
  const carry = task === 'carry' || task === 'check' || task === 'fill';
  const tip = task === 'drink' ? pulse(t, 0.07, 1.09, 2.12, 2.96) : 0;
  const biteAt = t < 3.92 ? FIRST_BITE : LAST_BITE;
  const bite = task === 'snack' ? pulse(t - biteAt, -0.93, -0.11, 0.092, 0.917) : 0;
  const wave = task === 'wave' && e.partner && e.focus ? pulse(t, 0.12, 0.71, 1.23, 1.94) : 0;
  const point = task === 'point' && e.partner && e.indicated ? pulse(t, 0.24, 0.83, 1.12, 1.79) : 0;
  const filling = task === 'fill' ? pulse(t, 0, 1.64, 6.29, 7.97) : 0;
  const take = task === 'toast' ? smooth((t - 0.28) / 1.23) : task === 'drink' ? smooth((3.23 - t) / 0.79) : 0;
  const unload = task === 'unload' ? smooth((t - 0.21) / 1.49) : task === 'arrange' ? 1 : 0;
  // Bend the knees before lowering the parcel. Early in a squat the knees
  // travel forward much faster than the hips descend.
  const greeting = task === 'scratch' ? smooth(body.affection) * pulse(t, 0.21, 1.34, 6.25, 7.71) : 0;
  const crouch = task === 'unload' ? pulse(t, 0.02, 1.38, 2.22, 3.67) : 0.48 * greeting;
  const parcelY = 1.054 - unload * 0.937 + stride * j.body.position.y * 0.63;
  const parcelZ = 0.371 + unload * 0.183;
  const indicated = e.indicated;
  const aim = indicated ? lookToward(e, indicated) : 0;
  const leftPoint = aim > 0;
  // Leave each arm to the gait until a specific task takes that hand.
  let latch = 0, bend = 0, twist = 0, pitch = 0, look = 0, wl = 0, wr = 0;
  left.set(0.27, 0.9, 0.12);
  right.set(-0.27, 0.9, 0.12);
  const focus = e.focus;
  const taking = tool ? pulse(t, 0.7, 0.98, e.duration - 0.96, e.duration - 0.67) : 0;
  if (focus) look = lookToward(e, focus) * weight;
  switch (task) {
    case 'scratch':
      bend = 0.724 * greeting;
      twist = 0.102 * greeting;
      look = -0.31 * weight;
      pitch = 0.62 * weight;
      break;
    case 'walk':
      if (child && !e.door) {
        // Settle onto the loaded side. Counter-rotate above the waist and let
        // each trailing elbow unfold a little later than the shoulder.
        const lag = gait.armSwing(0.44);
        j.spine.rotation.z += lag * 0.043;
        j.chest.rotation.y += swing * 0.105;
        j.head.rotation.y -= swing * 0.067;
        j.head.rotation.z -= lag * 0.034;
        j.elbowL.rotation.x -= 0.17 * stride + lag * 0.085;
        j.elbowR.rotation.x -= 0.17 * stride - lag * 0.085;
        pitch = stride * 0.035 * Math.sin(phase * 1.75);
      }
      break;
    case 'check':
    case 'carry':
    case 'fill': {
      wl = 1;
      // Keep the pail in the left hand and haul with the right.
      const loaded = !e.empty && task !== 'fill';
      const trail = gait.armSwing(0.52);
      left.set(0.419 + 0.011 * trail, (loaded ? 0.94 : 0.965) + 0.018 * trail * trail,
        0.14 - (loaded ? 0.041 : 0.078) * trail);
      // Bring the bail forward clear of the hem before turning it under the runnel.
      left.z += 0.084 * Math.sin(Math.PI * filling);
      left.lerp(wanted.set(0.263 / scale, 0.935 / scale, 0.49 / scale), filling);
      if (task === 'check') {
        left.z += 0.104 * weight;
        left.y += 0.047 * weight;
      }
      bend = filling * (child ? 0.37 : 0.57);
      twist = -0.06 + 0.11 * filling;
      pitch = task === 'check' ? 0.42 * weight : task === 'fill' ? 0.32 * pulse(t, 0, 0.87, 6.63, 7.91) : 0;
      look = task === 'check' ? 0.58 * weight : 0.21 * filling;
      if (e.waitingBehind) {
        // Watch the other pail, relax the carrying arm, then look up to step in.
        const watch = pulse(t, 0, 1.2, e.duration - 1.8, e.duration - 0.35);
        pitch = 0.24 * watch;
        look = 0.13 * watch;
        j.spine.rotation.z += 0.034 * watch;
        left.y -= 0.024 * watch;
      }
      break;
    }
    case 'water':
    case 'trim': {
      if (!tool) break;
      const cut = task === 'trim', working = pulse(t, 1, 2.1, e.duration - 2.05, e.duration - 1);
      const hand = cut ? left : right;
      root.worldToLocal(tool.getWorldPosition(hand));
      // Bring the wrist over the handle before closing the fingers.
      hand.y += (1 - taking) * 0.096;
      hand.z -= 0.056;
      if (cut) wl = weight; else wr = weight;
      bend = child ? weight * 0.34 : weight * (cut ? 0.80 : 0.634) - working * (cut ? 0.19 : 0.23);
      twist = weight * (cut ? 0.112 : -0.082) * (1 - working);
      pitch = weight * (child ? 0.16 : 0.39) - working * (child ? 0.21 : 0.12);
      look = weight * (cut ? 0.33 : -0.32) * (1 - working) + working * (cut ? 0.11 * Math.sin(t * 1.4) : 0.065);
      break;
    }
    case 'layCloth': {
      const draw = drawLinen(t), spread = smooth((t - 2.7) / 1.25);
      const ends = Math.min(t, e.duration - t);
      const contact = smooth((ends - 0.51) / 0.44);
      wl = smooth(ends / 0.5);
      wr = smooth((ends - 0.041) / 0.5);
      bend = weight * (child ? 0.535 - 0.277 * draw : 0.737 - 0.229 * draw);
      twist = weight * 0.015 * slow;
      pitch = weight * ((child ? 0.133 : 0.238) + 0.096 * draw);
      look = weight * (0.08 + 0.078 * slow);
      // Draw the near fold in with both hands. Ease the palms out to the
      // corners, flattening it before picking the fingers up.
      const edge = linenEdge(t) - (child ? 0.09 : WORK_STEP);
      const lift = (1 - contact) * 0.116 + 0.009 * (1 - smooth((t - 2.57) / 0.3));
      for (const s of [1, -1]) {
        const hand = s > 0 ? body.left : body.right;
        const x = 0.043 + s * (0.075 + spread * 0.068);
        const z = edge - 0.051 * scale + 0.041 * spread;
        (s > 0 ? left : right).set(x / scale, (0.844 + lift + (child ? 0.005 : 0.0066)) / scale + 0.016 * hand.vis.scale.x,
          (0.046 + (z - 0.046) * smooth((ends - 0.33) / 0.51)) / scale);
      }
      break;
    }
    case 'printCloth': {
      if (!tool) break;
      const ends = Math.min(t, e.duration - t);
      const ready = smooth((ends - 0.22) / 0.56);
      // Steady the selvedge with a flat left hand. The shoulder and gaze
      // follow the print from the ink pad, with a little weight on contact.
      root.worldToLocal(tool.getWorldPosition(right));
      const draw = (right.x * scale + 0.239) / 0.274;
      const pressure = smooth((0.968 - right.y * scale) / 0.027) * draw;
      wl = smooth(ends / 0.47);
      wr = smooth((ends - 0.043) / 0.52);
      left.set(0.182 / scale, (0.844 + (child ? 0.005 : 0.0066)) / scale + 0.016 * body.left.vis.scale.x + 0.097 * (1 - ready),
        (0.115 + 0.236 * ready) / scale);
      right.y += 0.124 * (1 - taking);
      right.z = 0.13 + (right.z - 0.186) * ready;
      bend = weight * (child ? 0.274 + 0.16 * draw + 0.044 * pressure : 0.51 + 0.037 * draw + 0.054 * pressure);
      twist = weight * (-0.132 + 0.27 * draw);
      pitch = weight * (child ? 0.151 : 0.33);
      look = weight * (-0.29 + 0.38 * draw);
      break;
    }
    case 'turnClay': {
      // Lift close to the apron. Come in from either side, turn the pot
      // to start the wheel, then compress the wall from the foot to the lip.
      const ends = Math.min(t, e.duration - t);
      const stroke = Math.min(Math.max(t - 1.32, 0), Math.max(0, e.duration - 2.64));
      const lift = (0.5 - 0.5 * Math.cos(stroke * Math.PI * 2 / THROW_BEAT)) * smooth((ends - 0.88) / 0.51);
      const wind = -0.18 + 0.44 * smooth((t - 0.92) / 0.8) - 0.26 * smooth((t - 1.72) / 0.9);
      bend = (0.496 - 0.085 * lift) * weight;
      pitch = (0.241 - lift * 0.039) * weight;
      twist = 0.39 * wind * weight;
      look = (-0.41 * wind + slow * 0.026) * weight;
      clay.r = CLAY_RADIUS / scale;
      clayTurn.setFromAxisAngle(dir.set(0, 1, 0), wind);
      wl = smooth(ends / 0.48);
      wr = smooth((ends - 0.07) / 0.48);
      for (const hand of [body.left, body.right]) {
        const k = hand.vis.scale.x, s = hand.s;
        const start = ends - (s > 0 ? 0 : 0.07);
        const around = smooth((start - 0.46) / 0.38);
        const extend = smooth((start - 0.23) / 0.54);
        const target = s > 0 ? left : right;
        target.set(s * (clay.r + k * clay.gap), 0, clay.cy * k).applyQuaternion(clayTurn);
        target.x += s * (1 - around) * 0.146;
        target.y = (WHEEL_TOP + 0.072 + 0.054 * lift + s * 0.006 + 0.059 * (1 - around)) / scale;
        target.z += (WHEEL_Z - WORK_STEP) / scale;
        target.z = 0.123 + (target.z - 0.123) * extend;
      }
      break;
    }
    case 'rollWax': {
      // Bring the heels of both hands down from above the board, roll from
      // the palms to the fingertips and back, then lift off before withdrawing.
      const ends = Math.min(t, e.duration - t);
      const travel = waxTravel(t, e.duration);
      // Follow the shallow hollow between the heel and the finger pads.
      const depth = 0.022 - travel * 0.18 - 0.0048 * Math.sin(Math.PI * travel / WAX_STROKE) ** 2;
      wl = smooth(ends / 0.42);
      wr = smooth((ends - 0.051) / 0.42);
      bend = (0.597 + (scale - 0.93) * 0.87 - travel * 1.26) * weight;
      pitch = (0.245 + 0.51 * travel) * weight;
      look = 0.028 * slow * weight;
      for (const s of [1, -1]) {
        const hand = s > 0 ? body.left : body.right;
        const start = ends - (s > 0 ? 0 : 0.051);
        const lift = 1 - smooth((start - 0.45) / 0.27);
        const forward = smooth((start - 0.248) / 0.43);
        (s > 0 ? left : right).set(s * (0.111 + travel * 0.16) / scale,
          WAX_TOP / scale + hand.vis.scale.x * depth + 0.117 * lift,
          (WAX_START - WORK_STEP - 2 * travel - 0.411 * (1 - forward)) / scale - 0.054 * hand.vis.scale.x);
      }
      break;
    }
    case 'press': {
      const { load, angle, flow } = pressStroke(t, e.duration);
      const ends = Math.min(t, e.duration - t);
      // Put the weight of the upper body through the wrists. On the return
      // the pawl takes the weight, leaving time to glance towards the spout.
      bend = weight * (child ? 0.114 + 0.224 * load : 0.3 + 0.247 * load);
      pitch = weight * (child ? 0.014 + load * 0.193 : 0.298 + load * 0.104);
      look = weight * (0.21 * flow + 0.035 * slow);
      twist = weight * 0.023 * slow;
      for (const s of [1, -1]) {
        const start = ends - (s === 1 ? 0.071 : 0);
        const reach = smooth(start / (child ? 0.824 : 0.745));
        const h = PIVOT_Y + LEVER * Math.sin(angle);
        const z = PIVOT_Z - LEVER * Math.cos(angle) - (child ? 0.09 : 0);
        const palm = s === 1 ? left : right;
        palm.set(s * (GRIP_X + 0.053 * (1 - reach)) / scale, h / scale + (child ? -0.058 : 0.09),
          (z - (child ? 0.143 : 0.233)) / scale);
        if (s === 1) wl = reach; else wr = reach;
      }
      break;
    }
    case 'wipe':
    case 'scrub':
    case 'stir': {
      wl = wr = weight;
      const rub = task === 'scrub', mix = task === 'stir';
      // Lean into a push and unweight the return. A stirring wrist makes an oval,
      // while the supporting hand remains at the edge of the bowl.
      // Hands arrive before the first stroke. Finish the last pass before
      // withdrawing, so the cloth cannot move on its own.
      const cycle = mix ? 3.5 * (t - TAKE_SPOON) : wipePhase(t, e.duration, rub);
      const stroke = Math.sin(cycle + 0.13 * Math.cos(cycle) ** 2);
      const returnStroke = Math.cos(cycle);
      bend = (0.414 + (mix ? 0.014 : 0.036) * stroke) * weight * (child ? 0.54 : 1);
      // The taller cook has to bring the shoulder down to the same bowl.
      if (mix) bend = weight * ((child ? 0.42 : 0.65 + 1.17 * (scale - 0.94)) + 0.012 * stroke);
      pitch = 0.23 * weight;
      twist = (0.054 * slow - 0.072 * returnStroke) * weight;
      look = -weight * (0.13 - 0.074 * stroke);
      const level = 0.835 / scale;
      const plane = level + 0.068;
      if (!mix) right.set(-0.164 + (rub ? 0.061 : 0.143) * stroke, plane,
        (child ? 0.416 : 0.504) + 0.039 * returnStroke + 0.034 * stroke);
      left.set(0.19 / scale, level + 0.046, (child ? 0.346 : 0.438) / scale);
      if (mix) {
        // Let the heel of the palm hang just over the near edge. Lean on
        // that side while the opposite shoulder follows the stirring wrist.
        left.y = level + 0.0238 * body.left.vis.scale.x;
        if (!child) left.z -= 0.024 / scale;
        twist = (-0.037 + 0.021 * returnStroke) * weight;
      }
      if (task === 'wipe' && (e.id === 'orrin' || e.id === 'lark')) {
        // Clean beside the press, clear of the handle and collecting cup.
        right.set((-0.318 + 0.044 * stroke) / scale, plane, (0.477 + 0.044 * returnStroke - (child ? 0.09 : 0)) / scale);
        left.set(0.138 / scale, level + 0.046, (0.447 - (child ? 0.09 : 0)) / scale);
      }
      if (task === 'wipe' && (e.id === 'fenn' || e.id === 'ena')) {
        right.z = (0.474 - WORK_STEP + 0.021 * returnStroke) / scale;
        left.z -= WORK_STEP / scale;
      }
      if (task === 'wipe' && (e.id === 'nessa' || e.id === 'bram')) {
        // Pick up the wet clay on the clear wood beside the turntable.
        right.x = (-0.337 + 0.038 * stroke) / scale;
        right.z = (0.397 + 0.05 * returnStroke) / scale;
        left.set(0.256 / scale, level + 0.046, 0.361 / scale);
      }
      if (task === 'wipe' && (e.id === 'mara' || e.id === 'pip')) {
        // Clear the board beside the print, leaving the wet ink alone.
        right.set((0.006 + 0.07 * stroke) / scale, plane + 0.009, (0.362 + 0.023 * returnStroke) / scale);
        left.set(0.222 / scale, level + 0.055, 0.35 / scale);
      }
      if (rub) {
        // Scrub the strip between the mixing bowl and the small crock.
        right.x = (-0.281 + 0.032 * stroke) / scale;
        right.z = ((child ? 0.336 : 0.436) + 0.03 * returnStroke) / scale;
      }
      if (cleaning) {
        const ends = Math.min(t, e.duration - t);
        const pressure = smooth(ends / 0.74);
        const pressBench = task === 'wipe' && (e.id === 'orrin' || e.id === 'lark');
        const base = child ? 0.447 : 0.62 + 0.96 * (scale - 0.94) + (pressBench ? 0.081 : 0);
        bend = pressure * (base + 0.023 * returnStroke);
        twist = pressure * (0.018 * slow - 0.033 * returnStroke);
        pitch = (child ? 0.19 : 0.29) * pressure;
        wl = smooth(ends / 0.82);
        wr = smooth((ends - 0.1) / 0.86);
        const board = (overCloth ? 0.844 : 0.835) / scale;
        right.y = board + CLOTH_H + 0.0238 * body.right.vis.scale.x;
        left.y = board + 0.0238 * body.left.vis.scale.x;
      }
      break;
    }
    case 'sit':
      pitch = seat * (0.094 + 0.038 * slow);
      look = 0.19 * pulse(t, 3.2, 4.3, 6.4, 7.9);
      twist = 0.074 * pulse(t, 3.7, 4.9, 6.4, 8.1);
      break;
    case 'sew': {
      const ends = Math.min(t, e.duration - t);
      wl = smooth(ends / 0.62);
      wr = smooth((ends - 0.23) / 0.66);
      const raise = smooth((ends - 0.65) / (LIFT_HOOP - 0.65));
      const pierce = pulse(stitch, 0.01, 0.11, 0.16, 0.28);
      bend = weight * (0.142 - 0.053 * pull);
      twist = weight * (-0.052 * pull + 0.021 * pierce);
      look = -0.055 * weight * pull;
      pitch = 0.41 * weight;
      const { hoop, needle, work } = body.sewing;
      work.visible = true;
      hoop.position.set(0.004 + 0.006 * slow * raise, 0.49 / scale + 0.225 + 0.092 * raise, 0.284 + 0.092 * raise);
      hoop.rotation.set(-0.32 * raise, 0.04 * slow * raise, 0.04 * pull * raise);
      left.set(0.136, -0.023, -0.105).applyQuaternion(hoop.quaternion).add(hoop.position);
      // Roll the needle toward the cloth. Work back from its point to the
      // gap between index pad and thumb, then to the wrist.
      const angle = -1.57 - 0.17 * raise + 0.4 * pull - 0.11 * pierce;
      stitchPalm.setFromAxisAngle(dir.set(1, 0, 0), angle).multiply(needleHold);
      needleAxis.set(1, 0, 0).applyQuaternion(stitchPalm);
      needle.quaternion.setFromUnitVectors(dir.set(0, 1, 0), needleAxis);
      const index = Math.min(8, Math.floor(sewingTime / SEAM));
      const advance = smooth((stitch - 0.56) / 0.36);
      stitchPin.set((Math.min(8, index + advance) - 4) * 0.011 - 0.092 * pull,
        0.03 * raise - 0.004 - 0.03 * pierce + 0.121 * pull, -0.047 * pull).applyQuaternion(hoop.quaternion).add(hoop.position);
      stitchPin.addScaledVector(needleAxis, NEEDLE_POINT);
      // A needle passes between the two distal pads, much further from
      // the palm than the spine of a book. The hand has its own scale.
      pinOffset.set(0.032, -0.1005, -0.0517).multiplyScalar(body.right.vis.scale.x).applyQuaternion(stitchPalm);
      right.copy(stitchPin).sub(pinOffset);
      break;
    }
    case 'stretch':
      // Ease a stiff shoulder after stitching, then brace both hands on the thighs to rise.
      wl = 0;
      wr = pulse(t, 0.24, 1.18, 2.22, 3.2);
      // The seated hips are substantially below the standing frame.
      right.set(0.081, 0.59 / scale + 0.31 + 0.014 * beat, 0.187);
      j.spine.rotation.z -= 0.065 * wr;
      twist = 0.17 * wr;
      pitch = 0.117 * wr;
      break;
    case 'snack': {
      const chew = pulse(t - biteAt, 0.13, 0.26, 1.06, 1.43);
      const jaw = Math.sin((t - biteAt) * 13.2);
      const glance = pulse(t, 0.04, 0.44, 0.86, 1.7) + pulse(t, 3.14, 3.73, 4.1, 4.78);
      pitch = 0.35 * glance + 0.127 * bite + 0.009 * jaw * chew;
      look = -0.29 * glance - 0.092 * bite;
      bend = 0.073 * glance + 0.056 * bite;
      twist = 0.073 * bite;
      body.say({ open: 0.74 * pulse(t - biteAt, -0.35, -0.12, -0.05, 0.072)
        + (0.091 + 0.069 * jaw) * chew, round: 0.12, smile: 0.09 * chew, brow: 0 });
      break;
    }
    case 'warm': {
      wl = wr = weight;
      const rub = pulse(t % 6.2, 2.1, 3.05, 4.52, 5.74);
      const slide = 0.038 * rub * Math.sin(9 * t);
      left.set(0.16 - rub * 0.113, 1.145 + slide, 0.45 - 0.156 * rub);
      right.set(-left.x, 1.145 - slide, left.z);
      bend = 0.138 * weight;
      pitch = 0.17 * weight;
      break;
    }
    case 'wave':
      wl = 0;
      wr = wave;
      right.set(-0.332 + 0.043 * Math.sin(8 * (t - 0.62)), 1.335 + 0.022 * beat, 0.235);
      twist = 0.067 * wave;
      pitch = 0.087 * pulse(t, 0.19, 0.51, 0.58, 1.06);
      break;
    case 'order':
      cup.visible = t > 1.9;
      // Catch the keeper's eye, nod once, then reach only as the mug arrives.
      pitch = -0.05 + 0.163 * pulse(t, 0.2, 0.58, 0.69, 1.12);
      wr = smooth((t - 1.9) / 0.68);
      break;
    case 'point': {
      wl = leftPoint ? point : 0;
      wr = leftPoint ? 0 : point;
      const s = leftPoint ? 1 : -1;
      // Indicate the actual workbench, with a soft elbow and the gaze leading the hand.
      (leftPoint ? left : right).set(s * 0.211 + 0.373 * Math.sin(aim), 1.164, 0.1 + 0.373 * Math.cos(aim));
      break;
    }
    case 'listen':
    case 'nod':
      wl = wr = 0;
      // Acknowledge a request after following the speaker's hand and looking back.
      const nod = t - (indicated ? 1.64 : 0.32);
      pitch = task === 'nod' ? pulse(nod, 0.26, 0.6, 0.67, 1.03) * 0.179 - 0.028 * pulse(nod, 0.74, 1, 1.09, 1.46)
        : 0.029 * slow * weight;
      bend = task === 'listen' ? 0.057 * weight : 0;
      j.head.rotation.z = 0.061 * weight;
      break;
    case 'toast':
    case 'drink': {
      wl = 0;
      wr = task === 'toast' ? 1 : smooth((4 - t) / 0.615);
      cup.visible = true;
      right.set(-0.219, BAR.top / scale + 0.07, (child ? 0.345 : 0.46) / scale);
      right.lerp(wanted.set(-0.212, 1.19, child ? 0.26 : 0.331), take);
      right.lerp(wanted.set(-0.119, 1.506, 0.219), tip);
      pitch = 0.18 * (1 - take) - 0.102 * tip - 0.049 * (task === 'drink' ? pulse(t, 1.1, 1.48, 1.72, 2.12) : 0);
      look = task === 'toast' ? -0.14 * (1 - take) : 0;
      bend = (child ? 0.19 : 0.092) * (1 - take);
      break;
    }
    case 'deliver':
    case 'unload': {
      const release = task === 'unload' ? smooth((t - 1.78) / 0.73) : 0;
      wl = wr = 1 - release;
      bend = 0.093 * wr + 1.065 * crouch;
      pitch = 0.19 * wr + 0.18 * smooth((4.2 - t) / 1.17) * unload;
      break;
    }
    case 'arrange': // Check the delivery slip after setting down the bundle.
    case 'read':
    case 'draw': {
      const write = task === 'draw', slip = task !== 'read';
      wl = write ? pulse(t, 0, 0.67, e.duration - 0.48, e.duration) : slip ? weight : 0;
      wr = write ? pulse(t, 0.22, 1.05, e.duration - 0.71, e.duration - 0.12) : 0;
      left.set(0.088, 1.132, 0.241);
      pitch = slip ? 0.34 * weight : (0.066 * slow - 0.046) * weight;
      bend = weight * (slip ? 0.045 : 0.083);
      twist = weight * (slip ? -0.052 : 0.047 * slow);
      look = (slip ? 0.04 : 0.15) * Math.sin(0.85 * t) * weight;
      break;
    }
    case 'rest': {
      // Let one shoulder settle lower, with a soft bend in that arm.
      // Ease back to the travelling pose before the next chore starts.
      const side = (e.id.charCodeAt(1) % 2 ? 1 : -1);
      const settle = weight * (0.82 + 0.18 * slow);
      const easy = side > 0 ? j.elbowL : j.elbowR;
      const shoulder = side > 0 ? j.shoulderL : j.shoulderR;
      j.spine.rotation.z -= side * settle * 0.048;
      j.neck.rotation.z += side * settle * 0.028;
      shoulder.rotation.x += 0.13 * settle;
      easy.rotation.x -= (child ? 0.51 : 0.37) * settle;
      easy.rotation.z -= side * 0.17 * settle;
      twist = 0.063 * slow * weight + 0.083 * side * settle;
      look = 0.18 * Math.sin(phase * 0.67) * weight;
      break;
    }
  }
  if (e.partner && focus) {
    const distance = Math.hypot(e.x - focus.x, e.z - focus.z);
    const eyes = Math.atan2(1.64 * (scale - PEOPLE[e.partner].scale), distance);
    pitch += eyes;
    if (indicated) {
      // The speaker looks first. The other follows the hand, then both look back.
      const follow = task === 'point' ? pulse(t, 0, 0.49, 1.07, 1.68) : pulse(t, 0.47, 1, 1.26, 1.87);
      const downward = Math.atan2(1.64 * scale - 0.94, Math.hypot(e.x - indicated.x, e.z - indicated.z));
      pitch += (downward - eyes) * follow;
      twist = aim * 0.39 * follow;
      look += (aim - look) * follow - twist;
    }
  }
  if (cup.visible) cupPole.set(-0.78 + 0.26 * tip, -1.45, -0.31 + 0.64 * tip);
  // A free hand can open the inn while the other keeps the bucket. Stay with
  // the latch side until it clears the step, even as it crosses the centreline.
  const d = e.door;
  if (e.glance) {
    look += e.glance * 0.74;
    twist += e.glance * 0.26;
  }
  if (d && !(d.left ? wl : wr)) {
    const x = (d.x - e.x) * Math.cos(e.facing) - (d.z - e.z) * Math.sin(e.facing);
    const z = (d.x - e.x) * Math.sin(e.facing) + (d.z - e.z) * Math.cos(e.facing);
    const grip = d.grip * smooth((z + 0.12) / 0.51);
    if (grip > 0) {
      latch = 0.36 * grip;
      (d.left ? left : right).set(x / scale, (d.y - y) / scale, z / scale);
      if (d.left) wl = grip; else wr = grip;
      look = Math.atan2(x, z) * grip;
    }
    bend = grip * 0.19 + (child ? 0 : 0.25 * d.open);
    pitch = 0.16 * d.open;
  }
  const blend = arrived ? 1 : 1 - Math.exp(-dt * 17);
  body.lean = damp(body.lean, bend + stride * (carry ? 0.047 : 0.065), 9, dt);
  body.turn = damp(body.turn, twist, 8, dt);
  j.spine.rotation.x += body.lean * 0.64;
  j.chest.rotation.x += body.lean * 0.36;
  j.chest.rotation.y += body.turn;
  // Gravity keeps an unoccupied arm hanging while the chest pitches forward.
  // In particular, after letting go of the parcel, the hands pass the knees on
  // the way up instead of swinging behind the hips. Reaches take over below.
  const hang = (1 - stride) * (1 - seat) * body.lean;
  j.shoulderL.rotation.x -= hang;
  j.shoulderR.rotation.x -= hang;
  j.chest.rotation.z += carry ? -0.054 : 0;
  body.pitch = damp(body.pitch, pitch, 11, dt);
  j.head.rotation.x += body.pitch - body.lean * 0.43;
  body.attention = Math.max(0, body.attention - dt);
  if (body.attention && !focus && !e.door && (task === 'walk' || task === 'rest' || task === 'sit' || task === 'carry')) {
    const a = Math.atan2(G.player.pos.x - e.x, G.player.pos.z - e.z) - e.facing;
    look = Math.atan2(Math.sin(a), Math.cos(a));
  }
  body.gaze = damp(body.gaze, Math.max(-0.93, Math.min(0.93, look)), 7, dt);
  j.head.rotation.y += body.gaze;
  // These are ordinary transform nodes. World-space reads below refresh just
  // the required ancestors, including after arm IK, without walking both skins.
  gait.standOrWalk(gait.stands(speed));
  const direction = e.direction ?? e.facing;
  gait.plant(dt, { x: speed * Math.sin(direction), z: speed * Math.cos(direction) });
  if (e.plantByBed) plantByBed(j, e.plantByBed);
  const flex = braced && !child ? weight * (0.152 + 0.88 * Math.max(0, scale - 0.965)) : crouch;
  if (flex) {
    const a = flex * 1.42, b = flex * 1.03;
    j.body.position.y -= j.P.thighL * (1 - Math.cos(a)) + j.P.shinL * (1 - Math.cos(b));
    j.body.position.z += j.P.shinL * Math.sin(b) - j.P.thighL * Math.sin(a);
    for (const side of ['L', 'R'] as const) {
      j[`thigh${side}`].rotation.x -= a;
      j[`knee${side}`].rotation.x += a + b;
      j[`ankle${side}`].rotation.x -= b;
    }
  }
  const sitting = { w: seat, hip: 0.49 + 0.09 * scale, foot: (child ? 0.61 : 0.41) * scale, before: 0, after: 0 };
  if (seat) sitPose(j, sitting, time);
  body.drape?.(dt, time, speed, seat);
  const hauling = task === 'deliver' || task === 'unload';
  if (braced) {
    // Bring the wrists up beside the apron, then out over the edge. Direct
    // interpolation of angles swept the fingers through the tabletop.
    for (const l of [true, false]) {
      if (!l && !cleaning) continue;
      const w = l ? wl : wr, target = l ? left : right;
      root.worldToLocal((l ? j.handL : j.handR).getWorldPosition(wrist));
      wrist.y += (target.y - wrist.y) * smooth(w * 1.89) + 0.145 * Math.sin(Math.PI * w);
      wrist.x += (target.x - wrist.x) * w;
      wrist.z += (target.z - wrist.z) * smooth((w - 0.27) / 0.73);
      // Keep the fingertips behind the near edge as the elbow drops.
      wrist.z -= 0.072 * pulse(w, 0, 0.19, 0.32, 0.61);
      reach(body, l, wrist, smooth(w * 3), 0);
    }
  }
  if (task === 'press') {
    // Start at the resting wrists, leading with the hands towards the
    // bar. Interpolating the shoulder angles alone threw both elbows out.
    for (const l of [true, false]) {
      const w = l ? wl : wr, palm = l ? left : right;
      root.worldToLocal((l ? j.handL : j.handR).getWorldPosition(wrist));
      wrist.lerp(palm, w);
      wrist.z += Math.sin(Math.PI * w) * (child ? 0.054 : 0.026);
      palm.copy(wrist);
    }
    wl = smooth(wl * 3.5);
    wr = smooth(wr * 3.5);
  }
  const working = task === 'rollWax' || task === 'turnClay' || task === 'printCloth' || task === 'layCloth' || task === 'press';
  if (!hauling && !braced && task !== 'sew')
    reach(body, true, working ? left : body.armL.lerp(left, blend), wl, working ? 0 : 0.037);
  // The handle solver below owns the entire return to rest. Easing an earlier
  // reach away as well accelerated the hand twice at the end of a drink.
  if (!hauling && !cleaning && task !== 'sew' && task !== 'draw' && task !== 'order' && task !== 'drink' && task !== 'toast' && task !== 'stir')
    reach(body, false, working ? right : body.armR.lerp(right, blend), wr, working ? 0 : 0.037);
  if (seat) {
    // The folded apron rises above the trouser seam at the top of the thigh.
    const rise = body.drape && e.id !== 'fenn' ? (child ? 0.049 : 0.038) : 0.007;
    restHands(j, sitting, [0, 1], undefined, rise, [], 1, task === 'sew' ? undefined : [wl, wr]);
    if (task === 'sew') {
      // Start on the skirt and lift the fingertips clear of it before
      // reaching in. The hoop stays on the lap until the left hand arrives.
      for (const l of [true, false]) {
        const w = l ? wl : wr;
        root.worldToLocal((l ? j.handL : j.handR).getWorldPosition(wrist));
        wrist.lerp(l ? left : right, w);
        wrist.y += (l ? 0.057 : 0.099) * Math.sin(Math.PI * w);
        reach(body, l, wrist, smooth(w * 2), 0.006);
      }
    }
  }
  const openPalm = task === 'warm' || task === 'press' ? 0.25 * weight : 0;
  const fingers = 0.35 - 0.18 * seat - openPalm;
  poseHand(body.left, fingers + (d?.left ? latch : 0), 0.19, leftPoint ? point : 0);
  poseHand(body.right, fingers - 0.27 * wave + (d?.left ? 0 : latch), 0.22, leftPoint ? 0 : point);
  if (greeting) {
    const { along, touch } = stroke(t);
    // Come over the nose from above. Follow the dog's actual head bone
    // through the nod and freeze the last contact point on interruption.
    if (e.petHead) {
      e.petHead.localToWorld(body.coatAt.set(0, 0.085 + 0.007 * along, 0.034 - 0.054 * along));
      root.worldToLocal(body.coatAt);
    }
    const ready = smooth(body.affection) * pulse(t, 0.49, 1.66, 5.93, 7.04);
    for (const hand of [body.left, body.right]) {
      const pat = hand === body.right;
      const amount = pat ? ready : greeting;
      if (!amount) continue;
      const lift = Math.sin(Math.PI * amount);
      if (pat) {
        goal.copy(body.coatAt);
        goal.y += 0.019 + lift * 0.21 + 0.037 * (1 - touch);
        goal.z -= 0.082 * hand.vis.scale.x + 0.072 * lift;
      } else {
        root.worldToLocal(j.kneeL.getWorldPosition(goal));
        goal.add(dir.set(0.048, body.drape ? 0.115 : 0.112, -0.073));
      }
      root.worldToLocal((pat ? j.handR : j.handL).getWorldPosition(wrist));
      wrist.lerp(goal, amount);
      wrist.x += hand.s * 0.048 * lift;
      reach(body, !pat, wrist, smooth(amount * 3), 0.004);
      poseHand(hand, 0.35 - amount * (pat ? 0.263 : 0.279), 0.19 + amount * 0.074);
      hand.vis.parent!.getWorldQuaternion(shoulder).invert();
      root.getWorldQuaternion(elbow);
      hand.vis.quaternion.copy(shoulder).multiply(elbow).multiply(palmDown)
        .slerp(freeHand.identity(), 1 - amount);
      if (pat) for (const [i, finger] of hand.f.entries()) {
        const scuff = 0.5 + 0.5 * Math.cos(10.9 * t - i * 0.56);
        finger.j[1].rotation.x += touch * amount * (0.042 + 0.122 * scuff);
        finger.j[2].rotation.x += touch * amount * (0.034 + 0.077 * scuff);
      }
    }
  }
  if (task === 'press' || (task === 'printCloth' && tool)) {
    const angle = task === 'press' ? pressStroke(t, e.duration).angle : 0;
    for (const hand of [body.left, body.right]) {
      const s = hand.s;
      if (tool && s === 1) continue;
      const start = Math.min(t, e.duration - t) - (s === 1 ? 0.071 : 0);
      const ready = tool ? smooth((start - 0.387) / 0.316) : smooth((start - 0.315) / 0.46);
      const closing = tool ? smooth((start - 0.588) / 0.421) : smooth((start - 0.548) / 0.466);
      if (!ready) continue;
      const r = (tool ? STAMP_RADIUS : GRIP_RADIUS) / scale;
      if (tool) {
        tool.getWorldPosition(rim);
        dir.set(1, 0, 0).transformDirection(tool.matrixWorld);
      } else {
        dir.set(-s, 0, 0).transformDirection(root.matrixWorld);
        rim.set(s * GRIP_X / scale, (PIVOT_Y + LEVER * Math.sin(angle)) / scale,
          (PIVOT_Z - LEVER * Math.cos(angle) - (child ? 0.09 : 0)) / scale);
        root.localToWorld(rim);
      }
      fingersAt(hand, closing, true);
      // Let the palm roll around the handle with the forearm. The first
      // solve places the elbow, the second follows it with the wrist.
      for (let pass = 0; pass < 2; pass++) {
        (s === 1 ? j.elbowL : j.elbowR).getWorldPosition(knuckles).sub(rim);
        knuckles.addScaledVector(goal.set(0, 0, -1).transformDirection(root.matrixWorld), 0.023);
        fistTurn(hand, dir, knuckles, rodTurn);
        wrist.copy(rim).sub(rodSeat(hand, r, wanted).applyQuaternion(rodTurn).multiplyScalar(scale));
        // Lead with the fingers over the top of the bar before closing.
        const over = tool ? 0.113 : child ? 0.078 : 0.087;
        wrist.add(goal.set(0, 0, 1).applyQuaternion(rodTurn).multiplyScalar(over * (1 - closing)));
        root.worldToLocal(wrist);
        if (!tool) wrist.z -= (child ? 0.048 : 0.177) * (1 - ready);
        // Correct the pole on the second pass without accelerating the
        // initial reach twice. Keep the approach used by the dye stamp.
        reach(body, s === 1, wrist, tool ? ready : 1 - Math.sqrt(1 - ready), 0);
      }
      wrapRound(hand, rod);
      hand.vis.parent!.getWorldQuaternion(shoulder).invert();
      hand.vis.quaternion.copy(shoulder).multiply(rodTurn);
      elbow.copy(hand.vis.quaternion);
      fingersAt(hand, closing * closing, false);
      hand.vis.quaternion.copy(elbow);
      if (ready < 1) hand.vis.quaternion.slerp(open[0], 1 - ready);
      // Pass the web around the near side before opposing the fingers. A
      // direct blend from a relaxed thumb goes straight through the wood.
      const lock = smooth((closing - 0.71) / 0.29);
      hand.thumb.j[0].rotation.set(1.59 - (child ? 0.17 : 0.328) * lock, -s * 2.18, 0);
      hand.thumb.j[1].rotation.set(0.635 * lock, 0, 0);
      hand.thumb.j[2].rotation.set(0.742 * lock, 0, 0);
      if (ready < 1) for (let i = 0; i < 3; i++) hand.thumb.j[i].quaternion.slerp(open[13 + i], 1 - ready);
    }
  }
  if (task === 'turnClay') {
    for (const hand of [body.left, body.right]) {
      const w = hand.s > 0 ? wl : wr;
      // Turn the palms in first, then curl the fingers as the clay arrives.
      // On the way back let the finger pads relax before lowering the wrists.
      const contact = smooth((Math.min(t, e.duration - t) - (hand.s > 0 ? 0.45 : 0.52)) / 0.377);
      poseHand(hand, 0.35 - 0.207 * w, 0.19);
      fingersAt(hand, contact, true);
      wrapRound(hand, clay);
      fingersAt(hand, contact, false);
      hand.vis.parent!.getWorldQuaternion(shoulder).invert();
      root.getWorldQuaternion(elbow);
      hand.vis.quaternion.copy(shoulder).multiply(elbow).multiply(clayTurn).multiply(hand.s > 0 ? clayL : clayR)
        .slerp(freeHand.identity(), 1 - w);
    }
  }
  if (task === 'rollWax' || task === 'printCloth' || task === 'layCloth') {
    for (const hand of [body.left, body.right]) {
      if (task === 'printCloth' && hand === body.right) continue;
      const w = hand === body.left ? wl : wr;
      poseHand(hand, 0.35 - 0.342 * w, 0.12);
      // Spread the thumbs away from the turning wax. A relaxed thumb
      // hooked the seam halfway through the inward stroke.
      hand.thumb.j[0].quaternion.premultiply(freeHand.setFromAxisAngle(dir.set(1, 0, 0), -0.134 * w));
      hand.vis.parent!.getWorldQuaternion(shoulder).invert();
      root.getWorldQuaternion(elbow);
      hand.vis.quaternion.copy(shoulder).multiply(elbow).multiply(palmDown)
        .slerp(freeHand.identity(), 1 - w);
    }
  }
  if (tool && taking && task !== 'printCloth') {
    root.worldToLocal(tool.getWorldPosition(rim));
    // A diagonal grip across the bows follows the shears as they leave
    // the block. The can has a separate bail, angled away from the spout.
    const cut = task === 'trim';
    const yaw = cut ? tool.rotation.y * 0.76 : 0;
    dir.set(cut ? -Math.cos(yaw) : 1, 0, -Math.sin(yaw)).transformDirection(tool.matrixWorld);
    const hand = cut ? body.left : body.right;
    // The palm's +Y points back to the wrist. Aim toward the elbow with a
    // small forward bias to keep the hand steady as the tool passes the chest.
    knuckles.set(0, 0, -1).transformDirection(root.matrixWorld).multiplyScalar(0.064);
    knuckles.add((cut ? j.elbowL : j.elbowR).getWorldPosition(goal)).sub(tool.getWorldPosition(wanted));
    fingersAt(hand, taking, true);
    const radius = 0.016 / scale;
    root.localToWorld(wrist.copy(rim)).sub(fistReach(hand, dir, knuckles, radius, wanted));
    reach(body, cut, root.worldToLocal(wrist), taking);
    hold(hand, dir, radius, knuckles);
    fingersAt(hand, taking, false);
  }
  if (wave) {
    // Fingers above the wrist, palm towards the other person, a little follow-through.
    const q = body.right.vis.quaternion;
    j.handR.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    // Palm is local -Z. Turning about Z showed the listener the back of the hand.
    q.setFromAxisAngle(dir.set(1, 0, 0), -2.83);
    q.premultiply(freeHand.setFromAxisAngle(dir.set(0, 0, 1), 0.19 * Math.sin((t - 0.74) * 8)));
    q.premultiply(elbow).premultiply(shoulder).slerp(elbow.identity(), 1 - wave);
  }
  if (point && indicated) {
    const hand = leftPoint ? body.left : body.right;
    root.localToWorld(dir.set(Math.sin(aim), 0, Math.cos(aim))
      .multiplyScalar(Math.hypot(e.x - indicated.x, e.z - indicated.z) / scale).setY(0.94 / scale));
    dir.sub(hand.vis.parent!.getWorldPosition(wrist)).normalize();
    hand.vis.parent!.getWorldQuaternion(shoulder).invert();
    dir.applyQuaternion(shoulder);
    hand.vis.quaternion.setFromUnitVectors(goal.set(0, -1, 0), dir).slerp(freeHand.identity(), 1 - point);
  }
  if (braced) {
    for (const hand of [body.left, body.right]) {
      const lead = hand === body.left;
      if (!lead && !cleaning) continue;
      const amount = smooth((lead ? wl : wr) * 1.96);
      poseHand(hand, 0.35 - 0.33 * amount, 0.16);
      hand.vis.parent!.getWorldQuaternion(shoulder).invert();
      root.getWorldQuaternion(elbow);
      hand.vis.quaternion.copy(shoulder).multiply(elbow).multiply(palmDown)
        .slerp(freeHand.identity(), 1 - amount);
      // Slightly splay the thumb off the working edge of the cloth.
      hand.thumb.j[0].quaternion.premultiply(freeHand.setFromAxisAngle(dir.set(1, 0, 0), -0.13 * amount));
    }
  }
  if (task === 'sew') {
    const { hoop, needle, thread } = body.sewing;
    const l = body.left, r = body.right;
    fingersAt(l, wl, true);
    pinch(l, 0.017, 0.011, 0.058);
    j.handL.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    l.vis.quaternion.copy(shoulder).multiply(elbow).multiply(hoop.quaternion).multiply(underHoop);
    fingersAt(l, wl, false);
    fingersAt(r, wr, true);
    // The index hooks over the shaft and the thumb opposes it. Both pads
    // meet at the working end. The last three fingers loosely close.
    r.f[0].j[0].rotation.set(0.42, 0, 0);
    r.f[0].j[1].rotation.set(1.47, 0, 0);
    r.f[0].j[2].rotation.set(0.77, 0, 0);
    r.thumb.j[0].rotation.set(1.28, 0, 0);
    r.thumb.j[1].rotation.set(-0.8, 0, 0);
    r.thumb.j[2].rotation.set(-1.02, 0, 0);
    for (let i = 1; i < r.f.length; i++) {
      const finger = r.f[i], curl = 0.72 + 0.068 * i;
      finger.j[0].rotation.set(curl * 0.65, 0, 0);
      finger.j[1].rotation.set(curl * 1.09, 0, 0);
      finger.j[2].rotation.set(curl * 0.72, 0, 0);
    }
    j.handR.getWorldQuaternion(shoulder).invert();
    r.vis.quaternion.copy(shoulder).multiply(elbow).multiply(stitchPalm);
    fingersAt(r, wr, false);
    // Keep the needle at the cloth while reaching for it. On the draw it
    // follows the pads, letting the trailing thread bow and then straighten.
    root.worldToLocal(j.handR.getWorldPosition(wrist)).add(pinOffset);
    needle.position.copy(stitchPin).lerp(wrist, smooth((wr - 0.97) / 0.03));
    thread(Math.min(9, Math.floor(sewingTime / SEAM + 0.65)), pull);
  }
  if (task === 'wipe' || task === 'scrub') {
    rag.visible = true;
    // Stay on the board while the hand is travelling to and from it.
    // A cloth pinned to a retracting wrist slid sideways off the bench.
    rag.position.set(right.x, (overCloth ? 0.844 : 0.835) / scale + CLOTH_H / 2, right.z + 0.081);
    rag.rotation.x = 0;
  }
  if ((task === 'draw' || task === 'arrange') && wl > 0.03) {
    note.visible = true;
    body.receipt.visible = task === 'arrange';
    body.sketch.ink.visible = false;
    const hand = body.left, board = 0.017, end = 0.061;
    fingersAt(hand, wl, true);
    pinch(hand, board, 0.012, end);
    j.handL.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    hand.vis.quaternion.copy(shoulder).multiply(elbow)
      .multiply(freeHand.setFromAxisAngle(dir.set(1, 0, 0), -0.31)).multiply(underPage);
    fingersAt(hand, wl, false);
    // Keep the edge between thumb and fingers as the wrist rolls up to read.
    note.quaternion.copy(elbow.invert()).multiply(hand.vis.getWorldQuaternion(shoulder)).multiply(underPage);
    root.worldToLocal(j.handL.getWorldPosition(note.position));
    note.position.add(wanted.set(-0.051, board + 0.006, 0.078 + end).applyQuaternion(note.quaternion));
    // The last marks stay on the slip while the pencil is being put away.
    if (task === 'draw') body.sketch.trace(t, e.duration, rim);
    if (wr > 0) {
      pencil.visible = true;
      // Lean the shaft back into the web of the thumb and keep the
      // knuckles to the side of the new marks. Lift to inspect the page.
      const inspect = smooth((t - e.duration + 1.1) / 0.43);
      pencil.rotation.set(-0.56 + 0.12 * inspect, 0, 0.53);
      dir.set(0, 1, 0).applyQuaternion(pencil.quaternion);
      // Trace the paper in its own sloping plane. Work backwards from the nib
      // to the pinch, lifting clear on approach and release.
      rim.x -= 0.094 * inspect;
      rim.y += 0.018 * (1 - wr) + 0.057 * inspect;
      rim.applyQuaternion(note.quaternion).add(note.position);
      const r = body.right;
      fistTurn(r, dir, knuckles.set(-0.77, 0.15, -1), writingPalm, -pencilSlant);
      pinOffset.set(0.031, -0.101, -0.052).multiplyScalar(r.vis.scale.x);
      wrist.copy(rim).addScaledVector(dir, 0.066).sub(goal.copy(pinOffset).applyQuaternion(writingPalm));
      reach(body, false, wrist, wr, 0.012);
      fingersAt(r, wr, true);
      writingGrip(r);
      j.handR.getWorldQuaternion(shoulder).invert();
      root.getWorldQuaternion(elbow);
      r.vis.quaternion.copy(shoulder).multiply(elbow).multiply(writingPalm);
      fingersAt(r, wr, false);
      // Even while coming up or putting it away, carry the pencil with the wrist.
      writingPalm.copy(elbow.invert()).multiply(r.vis.getWorldQuaternion(shoulder));
      pencil.quaternion.copy(writingPalm).multiply(pencilSeat);
      root.worldToLocal(j.handR.getWorldPosition(pencil.position));
      pencil.position.add(pinOffset.applyQuaternion(writingPalm))
        .add(wanted.set(0, 0.0185, 0).applyQuaternion(pencil.quaternion));
    }
  }
  if (hauling || task === 'arrange') {
    bundle.visible = true;
    bundle.position.set(0, parcelY, parcelZ);
    if (hauling && wl > 0) {
      dir.set(0, 1, 0).transformDirection(root.matrixWorld);
      for (const side of [1, -1]) {
        const hand = side > 0 ? body.left : body.right;
        knuckles.set(side * 0.21, 0, -1).transformDirection(root.matrixWorld);
        wrist.set(side * (0.266 + 0.09 * (1 - wl)), parcelY + 0.061, parcelZ - 0.023);
        root.localToWorld(wrist).sub(fistReach(hand, dir, knuckles, 0.013, wanted));
        reach(body, side > 0, root.worldToLocal(wrist), wl, 0.012);
        fingersAt(hand, wl, true);
        hold(hand, dir, 0.013, knuckles);
        fingersAt(hand, wl, false);
      }
    }
  }
  if (carry) {
    pail.visible = true;
    const step = Math.min(0.04, dt);
    body.velocity += step * (-27 * body.angle - 3.6 * body.velocity) - 1.29 * (speed - body.pace);
    body.angle += step * body.velocity;
    pail.rotation.set(-body.angle - 0.039 * swing, Math.atan2(filling, 1 - filling), 0);
    dir.set(0, 0, 1).applyQuaternion(pail.quaternion).transformDirection(root.matrixWorld);
    const draw = fillReach(child);
    rim.set((WELL.x - LIP.x) / scale, 0.913 / scale, (draw - 0.063) / scale);
    pail.position.copy(grip(body, true, dir, 0.017, rim, filling));
    water.visible = !e.empty && (task !== 'fill' || t > 2);
    water.position.y = -0.257 - (task === 'fill' ? (1 - smooth((t - 2) / 4)) * 0.103 : 0);
    water.rotation.z = -pail.rotation.x * 0.75 * filling;
    water.rotation.x = -pail.rotation.x * 0.75 * (1 - filling);
    if (task === 'fill') {
      const grasp = pulse(t, 0.04, 0.61, 7.43, 7.98);
      if (grasp > 0) {
        // Ease the wrist into the rope, then curl the fingers. The knot is
        // in world metres even for Pip and Lark.
        dir.set(0, 1, 0);
        knuckles.set(-0.45, 0, -1).transformDirection(root.matrixWorld);
        wrist.set(-PULL.x / scale, knotAt(t) / scale, (LIP.z - WELL.z + draw - PULL.z) / scale);
        root.localToWorld(wrist).sub(fistReach(body.right, dir, knuckles, 0.014 / scale, wanted));
        reach(body, false, root.worldToLocal(wrist), grasp, 0.01);
        const close = smooth((grasp - 0.52) / 0.48);
        fingersAt(body.right, close, true);
        hold(body.right, dir, 0.014 / scale, knuckles);
        fingersAt(body.right, close, false);
      }
    }
    if (task === 'fill' && t > FLOW.from && t < FLOW.to) {
      const length = Math.max(0.01, LIP.y / scale - pail.position.y - water.position.y);
      stream.visible = true;
      stream.position.set((WELL.x - LIP.x) / scale, LIP.y / scale - length / 2, draw / scale);
      stream.scale.y = length;
    }
  }
  body.pace = speed;
  if (task === 'stir') {
    spoon.visible = true;
    // The inside of the bowl is fixed in metres, not a fraction of the cook's height.
    // Pivot the shaft about the stirring end. A shorter cook angles it further in.
    const path = spoonPath(t, e.duration, child);
    spoon.rotation.set(path.pitch, 0, path.roll);
    dir.set(0, 1, 0).applyQuaternion(spoon.quaternion);
    rim.set(SOUP_X + path.x, path.y, soupZ(child) + path.z);
    rim.addScaledVector(dir, HANDLE).divideScalar(scale);
    dir.transformDirection(root.matrixWorld);
    knuckles.set(-0.42, 0.24, -1).transformDirection(root.matrixWorld);
    root.localToWorld(wrist.copy(rim)).sub(fistReach(body.right, dir, knuckles, 0.009 / scale, wanted));
    root.worldToLocal(wrist);
    // Lift before reaching across the tabletop. On the way back let the
    // fingers open clear of the rim, and lower only after passing the edge.
    if (weight < 1) {
      root.worldToLocal(j.handR.getWorldPosition(local));
      wrist.y = local.y + (wrist.y - local.y) * smooth(weight * 1.8) + 0.1 * Math.sin(Math.PI * weight);
      wrist.z = local.z + (wrist.z - local.z) * smooth((weight - 0.31) / 0.69);
      wrist.x = local.x + (wrist.x - local.x) * weight;
    }
    reach(body, false, wrist, smooth(weight * 3), 0.012);
    fingersAt(body.right, weight, true);
    hold(body.right, dir, 0.009 / scale, knuckles);
    spoon.position.copy(rim);
    fingersAt(body.right, weight, false);
  }
  if (task === 'snack') {
    const { root: cake, outer, fracture } = body.biscuit, r = body.right;
    const first = biteAt === FIRST_BITE;
    const holdCake = pulse(t, 0.24, 0.57, LAST_BITE + 0.11, LAST_BITE + 0.57);
    const lift = pulse(t, 0.53, 1.49, LAST_BITE + 0.23, 6.86);
    const active = pulse(t, 0, 0.55, 6.32, 7.23);
    cake.visible = t >= 0.56 && t < LAST_BITE;
    outer.visible = t < FIRST_BITE;
    fracture.visible = !outer.visible;
    // Take a biscuit from the belt. Angle the free end towards the mouth,
    // then present the shorter broken edge for the second bite.
    const takeOut = smooth((t - 0.55) / 0.73);
    fistTurn(r, dir.set(0.59, -0.55, 0.14), knuckles.set(-0.19, 0.61, -0.73), writingPalm);
    fistTurn(r, dir.set(0.65, 0.75, -0.28), knuckles.set(0.1, -0.35, -0.9), freeHand);
    writingPalm.slerp(freeHand, takeOut);
    fistTurn(r, dir.set(0.53, 0.36, -0.8).normalize(), knuckles.set(-0.45, -1, -0.37), freeHand);
    writingPalm.slerp(freeHand, bite);
    root.worldToLocal(body.purse.localToWorld(rim.set(-0.044, 0.08, 0.052)));
    rim.lerp(goal.set(-0.192, 1.252 + 0.022 * slow, 0.385), lift);
    rim.x -= 0.046 * Math.sin(takeOut * Math.PI);
    rim.lerp(goal.set(-0.327, 0.947, 0.105), smooth((t - 5.73) / 1.36));
    root.worldToLocal(body.mouth.getWorldPosition(lips));
    rim.lerp(lips, bite);
    rim.z += Math.sin(bite * Math.PI) * 0.075;
    root.worldToLocal(j.handR.getWorldPosition(local));
    // Let the forearm lead the turn while taking the biscuit out. A rigid
    // pinch angled for the mouth twisted the wrist back against the purse.
    const align = (0.84 - 0.42 * bite) * active;
    for (let pass = 0; pass < 3; pass++) {
      // As the bite meets the lip the pivot moves from the pinch to the
      // free edge. The wrist can still roll without moving the bite.
      pinOffset.set(CAKE_X + bite * CAKE_HALF * (first ? 3 : 1), CAKE_Y, CAKE_Z)
        .multiplyScalar(r.vis.scale.x).applyQuaternion(writingPalm);
      wrist.copy(local).lerp(goal.copy(rim).sub(pinOffset), active);
      reach(body, false, wrist, active, 0.009);
      if (pass === 2 || !align) break;
      root.worldToLocal(j.elbowR.getWorldPosition(knuckles));
      root.worldToLocal(j.handR.getWorldPosition(goal));
      knuckles.sub(goal).normalize();
      dir.set(0, 1, 0).applyQuaternion(writingPalm);
      freeHand.setFromUnitVectors(dir, knuckles).slerp(shoulder.identity(), 1 - align);
      writingPalm.premultiply(freeHand);
    }
    j.handR.getWorldQuaternion(shoulder).invert();
    root.getWorldQuaternion(elbow);
    r.vis.quaternion.slerp(shoulder.multiply(elbow).multiply(writingPalm), active);
    fingersAt(r, holdCake, true);
    writingGrip(r, true);
    fingersAt(r, holdCake, false);
  }
  if (task === 'drink' || task === 'toast' || task === 'order' && t > 1.9) {
    cup.visible = true;
    // Meet the lip first, rotate about it for the swallow and level out before lowering.
    const swallow = task === 'drink' ? pulse(t, 1.04, 1.52, 1.72, 2.15) : 0;
    cup.rotation.x = -0.386 * tip - 0.345 * swallow;
    const bar = child ? 0.39 : 0.537;
    rim.set(-0.219, BAR.top / scale + 0.07, bar / scale);
    // Come up on the near side, then over the counter. Keep the fingers
    // above its lip on the way back until the wrist can drop safely.
    const contact = task === 'order' ? smooth((t - 2.46) / 0.54) : task === 'toast' ? 1 : smooth((3.58 - t) / 0.35);
    if (contact < 1) {
      // Follow a path in space from the relaxed wrist. Blending the elbow
      // first sent a child's hand outward through the front of the bar.
      root.worldToLocal(j.handR.getWorldPosition(right));
      right.lerp(goal.set(-0.319, BAR.top / scale + 0.167, (child ? 0.071 : 0.206) / scale), wr);
    }
    if (!contact) {
      reach(body, false, right, smooth(wr / 0.14));
      cup.position.copy(rim);
    } else {
      // The contact point is the near lip of the vessel, with the handle to the right of the nose.
      root.worldToLocal(body.mouth.getWorldPosition(lips));
      lips.sub(goal.set(0.108, 0.07, -0.059).applyQuaternion(cup.quaternion));
      // Clear the edge before lowering the mug. Especially important for Pip and Lark,
      // whose resting hands are well below counter height.
      rim.x += (right.x - rim.x) * take - 0.027 * Math.sin(tip * Math.PI);
      const across = child ? take * (1.65 - 0.65 * take) : take;
      rim.z += ((child ? 0.26 : 0.331) - rim.z) * across;
      if (task === 'toast') rim.y += 0.054 * pulse(t, 0.94, 1.81, 2.07, 2.96);
      const clear = smooth((take - 0.61) / 0.39);
      rim.y += (1.19 - rim.y) * clear + 0.048 * Math.sin(take * Math.PI);
      rim.lerp(lips, tip);
      rim.z += 0.046 * Math.sin(tip * Math.PI);
      dir.set(0, 1, 0).applyQuaternion(cup.quaternion).transformDirection(root.matrixWorld);
      // With the elbow folded the forearm can line up with the handle. Use the cup frame
      // to keep the wrist on the outside of the mug throughout the sip.
      knuckles.set(-0.35 - tip * 0.61, -0.52, -1 + tip * 1.27).transformDirection(root.matrixWorld);
      fingersAt(body.right, contact, true);
      root.localToWorld(wrist.copy(rim)).sub(fistReach(body.right, dir, knuckles, 0.008, wanted));
      root.worldToLocal(wrist);
      if (contact < 1) wrist.lerp(right, 1 - contact);
      reach(body, false, wrist, 1, 0.012);
      const grasp = grip(body, false, dir, 0.008, rim, 0, knuckles);
      fingersAt(body.right, contact, false);
      cup.position.copy(take ? grasp : rim);
    }
  }
  body.last.copy(root.position);
}
