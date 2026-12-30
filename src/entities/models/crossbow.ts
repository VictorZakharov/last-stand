// The Ranger's crossbow. The left hand carries it, the right follows a second grip
// until the reload. Both views use the same shot clock, down to each volley in a channel.
import { floats, Geometry, Material, Mesh, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { lerp, smooth } from '../../util';
import type { AnimState } from '../../types';
import { dirFromEyes, fromEyes, toEyes } from '../eyesFrame';
import { clampWrist, girdlePlace, GRIPPED_FLEXION, shoulderAngles, wristAngles, wristTurn, type BodyShape } from './anatomy';
import { solveArm } from './armIK';
import { ARROW, arrowGeometry, GRIP, GRIP_R } from './bow';
import { fistAxisLocal, fistReach, fistTurn, hold, loosen, SLANT, type Hand } from './hands';
import { joint, part, ramp, updateJoints, type Joints } from './rig';
import { Sculpt, taperTube } from './shapes';

const UP = new Vec3(0, 1, 0), FORWARD = new Vec3(0, 0, 1);
// The point held between the fingers, measured from the back of the bolt.
const PINCH = 0.088;
const PULL = 0.34, TAKE = 0.55, CLEAR = 0.665, SEAT = 0.875;

function arc(out: Vec3, a: Vec3, b: Vec3, c: Vec3, d: Vec3, t: number): void {
  const u = 1 - t;
  out.copy(a).multiplyScalar(u ** 3).addScaledVector(b, 3 * u * u * t)
    .addScaledVector(c, 3 * u * t * t).addScaledVector(d, t ** 3);
}
const BACK = -0.22, FRONT = 0.184, TRACK = 0.111, HALF = ARROW / 4;
// Allow for the whole tilted fist below the stock. Its underside is lower at
// the trigger than at the foregrip. Keep the two palm targets on the wraps.
const FRONT_Y = -0.052, REAR_Y = -0.066;
/** the box on the rail (m): its middle, how far it comes down onto it, and how fast it does and goes (s) */
const BOX = { y: TRACK + 0.022, z: 0.01, drop: 0.09, on: 0.28, off: 0.16 };
const end = new Vec3(0.468, 0.019, -0.13);
const ease = (t: number, a: number, b: number) => smooth(ramp(t, a, b));

interface Finish {
  wood: Material; leather: Material; brass: Material; thread: Material; arrow: Material;
  iron: Material; edge: Material; bone: Material;
}
interface Pose { p: Vec3; q: Quat }

// Oval sections with softened corners. The stock is drawn along z, each wing along ±x.
// Each row gives distance, centre height, sweep, half width and half depth.
type Ring = [number, number, number, number, number];
function carving(rows: Ring[], side = 0): Geometry {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [];
  const edge = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.56);
  const steps = 12;
  rows.forEach(([s, y, offset, w, h], i) => {
    for (let k = 0; k < steps; k++) {
      const a = k * Math.PI * 2 / steps;
      const u = w * edge(Math.cos(a)), v = h * edge(Math.sin(a));
      if (side) pos.push(side * s, y + v, offset - side * u);
      else pos.push(offset + u, y + v, s);
      uv.push(0.5 + 0.48 * Math.cos(a), s * 2);
      if (i === 0) continue;
      const l = (i - 1) * steps + k, r = (i - 1) * steps + (k + 1) % steps;
      ix.push(l, r, l + steps, r, r + steps, l + steps);
    }
  });
  const last = (rows.length - 1) * steps;
  for (let i = 1; i < steps - 1; i++) ix.push(0, i + 1, i, last, last + i, last + i + 1);
  const geo = new Geometry();
  geo.setAttribute('position', floats(pos, 3));
  geo.setAttribute('uv', floats(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

export class Crossbow {
  readonly group = new Node();
  readonly frontGrip = new Vec3(0, FRONT_Y, GRIP.z);
  readonly rear = joint(this.group, 0, REAR_Y, BACK);
  readonly point = new Vec3(0, TRACK, BACK + HALF);
  readonly edge = new Vec3();
  private readonly wings: { side: number; pivot: Node; line: Mesh }[] = [];
  private readonly bolts: Mesh[] = [];
  private readonly at = new Vec3();
  private readonly axis = new Vec3();
  private readonly up = new Vec3();
  private readonly pinch = new Vec3();
  private readonly pickup = new Vec3();
  private readonly mouth = new Vec3();
  private readonly high = new Vec3();
  private readonly bendA = new Vec3();
  private readonly bendB = new Vec3();
  private readonly direction = new Vec3();
  private readonly target = new Vec3();
  private readonly local = new Quat();
  private readonly wrist = new Vec3();
  private readonly turn = new Quat();
  private readonly pole = new Vec3();
  private readonly pose = { p: new Vec3(), q: new Quat() };
  private readonly saved = [new Quat(), new Quat(), new Quat()];
  private contact = 1;
  /** Full Auto's box of bolts, and how far it's snapped on (0: away). */
  private readonly box = joint(this.group, 0, BOX.y, BOX.z);
  private boxed = 0;

  constructor(m: Finish) {
    const g = this.group, sculpt = new Sculpt('rangerCrossbow');
    g.name = 'crossbow';
    this.rear.name = 'crossbowRear';
    g.visible = false;
    // Broad planes of figured timber, with a long straight back and a carved drop at the heel.
    const stock: Ring[] = [
      [-0.413, 0.032, 0, 0.035, 0.051], [-0.393, 0.034, 0, 0.038, 0.052],
      [-0.346, 0.042, 0, 0.035, 0.046], [-0.281, 0.049, 0, 0.032, 0.043],
      [-0.245, 0.051, 0, 0.037, 0.045], [-0.217, 0.05, 0, 0.043, 0.049],
      [-0.16, 0.052, 0, 0.044, 0.047], [-0.115, 0.059, 0, 0.038, 0.04],
      [-0.056, 0.063, 0, 0.035, 0.036], [0.025, 0.055, 0, 0.039, 0.044],
      [0.085, 0.054, 0, 0.042, 0.045], [0.143, 0.047, 0, 0.048, 0.052],
      [0.193, 0.046, 0, 0.05, 0.052], [0.236, 0.049, 0, 0.044, 0.047],
      [0.249, 0.05, 0, 0.036, 0.038],
    ];
    sculpt.add(carving(stock), m.wood, g);
    const trim = (on: Node, material: Material, pts: number[][], r: number, taper = 0, steps = 10) =>
      sculpt.add(taperTube(pts.map(([x, y, z]) => new Vec3(x, y, z)), t => r * (1 - taper * t), steps, 6), material, on);
    // Sample the surface at each end of a band. Even the narrow strands follow
    // the changing slope of the wood and stay attached as the arms move.
    const band = (on: Node, side: number, rows: Ring[], at: number, width: number, pad: number, mat: Material) => {
      const ring = (s: number, extra: number): Ring => {
        const i = rows.findIndex(row => row[0] >= s);
        const a = rows[i - 1], b = rows[i], t = (s - a[0]) / (b[0] - a[0]);
        return [s, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t) + extra, lerp(a[4], b[4], t) + extra];
      };
      sculpt.add(carving([ring(at - width / 2, pad * 0.55), ring(at, pad), ring(at + width / 2, pad * 0.55)], side), mat, on);
    };
    const stud = (on: Node, x: number, y: number, z: number, r: number, side = false) =>
      sculpt.add(shapes.sphere(r, 8, 4), m.brass, on, [x, y, z], [0, 0, 0], side ? [0.6, 1, 1] : [1, 0.6, 1]);
    for (const { y, z } of [this.frontGrip, this.rear.position]) {
      sculpt.add(shapes.cylinder(GRIP_R, GRIP_R, 0.14, 12), m.leather, g, [0, y + 0.007, z]);
      for (let i = -2; i <= 2; i++)
        sculpt.add(shapes.cylinder(0.024, 0.023, 0.015, 10), m.leather, g, [0, y + i * 0.018, z], [0.18, 0, 0]);
      sculpt.add(shapes.cylinder(0.025, 0.021, 0.011, 10), m.iron, g, [0, y - 0.063, z]);
    }
    band(g, 0, stock, -0.398, 0.028, 0.005, m.iron);
    band(g, 0, stock, -0.38, 0.006, 0.003, m.brass);
    band(g, 0, stock, -0.246, 0.015, 0.005, m.iron);
    band(g, 0, stock, 0.122, 0.028, 0.005, m.leather);
    for (const z of [0.112, 0.13]) band(g, 0, stock, z, 0.005, 0.007, m.thread);
    band(g, 0, stock, 0.229, 0.024, 0.005, m.iron);
    trim(g, m.iron, [[-0.041, 0.045, 0.213], [-0.066, 0.032, 0.269], [-0.073, 0.029, 0.344],
      [-0.052, 0.026, 0.365], [0, 0.025, 0.369], [0.052, 0.026, 0.365], [0.073, 0.029, 0.344],
      [0.066, 0.032, 0.269], [0.041, 0.045, 0.213]], 0.01, 0, 24);
    // Run the knuckle guard around the outside of the fist and into the heel.
    trim(g, m.iron, [[0, 0.026, -0.123], [0, -0.054, -0.122], [0, -0.116, -0.141],
      [0, REAR_Y - 0.064, -0.181], [0, REAR_Y - 0.064, BACK]], 0.005, 0.15, 18);
    for (const side of [-1, 1]) {
      // Bone borders and a pointed escutcheon inlaid down each cheek.
      sculpt.add(shapes.box(0.009, 0.006, 0.33), m.bone, g, [side * 0.017, 0.1, -0.058]);
      sculpt.add(shapes.box(0.004, 0.005, 0.235), m.iron, g, [side * 0.026, 0.098, -0.022]);
      sculpt.add(carving([[-0.258, 0.053, side * 0.036, 0.004, 0.004], [-0.213, 0.052, side * 0.042, 0.007, 0.036],
        [-0.181, 0.054, side * 0.044, 0.006, 0.036], [-0.152, 0.057, side * 0.043, 0.005, 0.021],
        [-0.087, 0.063, side * 0.036, 0.003, 0.003]]), m.iron, g);
      for (const z of [-0.215, -0.166, 0.226]) stud(g, side * 0.049, 0.054, z, 0.008, true);
      for (const sign of [-1, 1]) {
        trim(g, m.bone, [[side * 0.036, 0.041, -0.377], [side * 0.036, 0.044 + sign * 0.018, -0.338],
          [side * 0.034, 0.05 + sign * 0.014, -0.305], [side * 0.033, 0.052, -0.269]], 0.0026, 0.32);
      }
      stud(g, side * 0.036, 0.045, -0.333, 0.007, true);
      const pivot = joint(g, 0, TRACK - 0.025, FRONT);
      // Low forged arch with a bright bevel, stepped shoulders and upturned ears.
      const wing: Ring[] = [
        [0.018, -0.012, 0.004, 0.028, 0.034], [0.066, -0.01, 0.007, 0.031, 0.036],
        [0.107, -0.008, 0.008, 0.029, 0.034], [0.131, -0.006, 0.007, 0.027, 0.032],
        [0.174, -0.004, 0.002, 0.022, 0.025], [0.242, -0.003, -0.013, 0.018, 0.021],
        [0.316, -0.002, -0.041, 0.015, 0.018], [0.379, 0, -0.075, 0.014, 0.016],
        [0.422, 0.003, -0.108, 0.012, 0.013], [0.441, 0.006, -0.126, 0.014, 0.015],
        [0.458, 0.014, -0.138, 0.012, 0.012], [end.x, end.y, end.z, 0.009, 0.009],
        [0.477, 0.026, -0.123, 0.008, 0.005], [0.48, 0.034, -0.113, 0.002, 0.002],
      ];
      sculpt.add(carving(wing, side), m.iron, pivot);
      const face = wing.slice(3, 10);
      trim(pivot, m.edge, face.map(([x, y, z, w, h]) => [side * x, y + 0.91 * h, z - 0.68 * w]), 0.0027, 0.42);
      trim(pivot, m.edge, face.map(([x, y, z, w, h]) => [side * x, y - 0.73 * h, z - 0.9 * w]), 0.0021, 0.48);
      // Bundles of raised cord over oxblood leather. The last two turns cross
      // the bundle rather than reading as another set of even metal stripes.
      band(pivot, side, wing, 0.08, 0.065, 0.006, m.leather);
      for (let i = 0; i < 6; i++)
        band(pivot, side, wing, 0.06 + i * 0.0078, 0.0076, 0.01, m.thread);
      for (const d of [-1, 1]) {
        trim(pivot, m.leather, [[side * 0.049, 0.018 * d, -0.024], [side * 0.08, -0.009, -0.037],
          [side * 0.112, -0.031 * d - 0.006, -0.02]], 0.004);
      }
      // A pierced lozenge and small brass nails catch the light from the eyes.
      for (const d of [-1, 1]) {
        trim(pivot, m.brass, [[side * 0.123, -0.006, -0.022], [side * 0.164, -0.005 + 0.012 * d, -0.0195],
          [side * 0.212, -0.004 + 0.009 * d, -0.025], [side * 0.254, -0.003, -0.035]], 0.0025, 0.55);
        trim(pivot, m.brass, [[side * 0.121, 0.026, 0.007], [side * 0.159, 0.022, 0.004 + d * 0.015],
          [side * 0.216, 0.02, -0.006]], 0.0026, 0.48);
      }
      stud(pivot, side * 0.164, -0.005, -0.021, 0.009);
      stud(pivot, side * 0.16, 0.023, 0.003, 0.007);
      band(pivot, side, wing, 0.426, 0.04, 0.0065, m.leather);
      for (const x of [0.411, 0.418, 0.437]) band(pivot, side, wing, x, 0.005, 0.0078, m.thread);
      band(pivot, side, wing, 0.451, 0.008, 0.0045, m.brass);
      const line = part(shapes.cylinder(0.0026, 0.0026, 1, 7).translate(0, 0.5, 0), m.thread, g);
      line.castShadow = false;
      line.userData.drawsAlone = true;
      this.wings.push({ side, pivot, line });
    }
    this.buildBox(sculpt, m);
    sculpt.build();
    this.box.traverse((o) => { if (o instanceof Mesh) { o.castShadow = false; o.userData.drawsAlone = true; } });
    this.box.visible = false;
    for (let i = 0; i < 5; i++) {
      const bolt = part(arrowGeometry(), m.arrow, g);
      bolt.name = 'bolt';
      bolt.userData.drawsAlone = true;
      bolt.castShadow = false;
      bolt.scale.set(1.1, 1.1, 0.5);
      this.bolts.push(bolt);
    }
    this.set(1, 1);
  }

  /** Full Auto's box: a low timber box in iron bands, a brass catch towards him, a row of bolts out of its mouth over
   *  the rail. Low, as through his eyes a deep one stood over the crosshair. Built with the crossbow, so its glow, its
   *  first-person layer and its pipelines are the weapon's. */
  private buildBox(sculpt: Sculpt, m: Finish): void {
    const b = this.box;
    b.name = 'rattlebox';
    sculpt.add(shapes.box(0.068, 0.03, 0.15), m.wood, b);
    for (const z of [-0.07, 0, 0.07]) sculpt.add(shapes.box(0.073, 0.035, 0.011), m.iron, b, [0, 0, z]);
    for (const x of [-0.034, 0.034]) sculpt.add(shapes.box(0.007, 0.007, 0.154), m.brass, b, [x, 0.0155, 0]);
    for (const x of [-0.017, 0.017]) sculpt.add(shapes.box(0.003, 0.0015, 0.146), m.iron, b, [x, 0.0155, 0]);
    sculpt.add(shapes.cylinder(0.0065, 0.0065, 0.022, 10), m.brass, b, [0, 0.004, -0.079], [0, 0, Math.PI / 2]);
    for (const x of [-0.022, 0, 0.022]) {
      sculpt.add(shapes.cylinder(0.005, 0.005, 0.03, 7), m.wood, b, [x, 0, 0.088], [Math.PI / 2, 0, 0]);
      sculpt.add(shapes.cylinder(0.0005, 0.0095, 0.03, 6), m.edge, b, [x, 0, 0.116], [Math.PI / 2, 0, 0]);
    }
  }

  /** The arms and their bindings move together. Recompute the ends of the two lines
   *  in the same frame so neither lags its ornament by a frame at the release. */
  private set(pull: number, count: number): void {
    for (const { side, pivot, line } of this.wings) {
      pivot.rotation.y = side * 0.16 * pull;
      this.edge.set(side * end.x, end.y, end.z).applyQuaternion(pivot.quaternion).add(pivot.position);
      line.position.set(0, TRACK, lerp(FRONT + end.z, BACK, pull));
      this.axis.subVectors(this.edge, line.position);
      line.scale.y = this.axis.length();
      line.quaternion.setFromUnitVectors(UP, this.axis.normalize());
    }
    for (let i = 0; i < this.bolts.length; i++) {
      const bolt = this.bolts[i];
      bolt.visible = i < count;
      if (bolt.visible) {
        bolt.position.copy(this.point);
        bolt.position.x += (i - (count - 1) / 2) * 0.022;
        bolt.quaternion.identity();
      }
    }
  }

  /** Follow the posed quiver, then clear the shoulder before crossing the chest.
   *  All four points of each arc move with the hero, even during a turn. */
  private retrieve(j: Joints, quiver: Node, t: number, fp: boolean): void {
    const { at, pickup, mouth, high, bendA, bendB, target, direction } = this;
    const { chest, root, neck } = j;
    const { p, q } = this.pose;
    const s = root.scale.x;
    quiver.localToWorld(pickup.set(-0.026, 0.39, -0.012));
    quiver.localToWorld(mouth.set(-0.026, 0.16, -0.012));
    // Pull along the quiver until the point clears the rim. The next curve
    // starts in the same direction, rounding the high point of the reach.
    high.copy(pickup).addScaledVector(direction.subVectors(pickup, mouth).normalize(), 0.174 * s);
    target.set(0, TRACK, BACK + PINCH).multiplyScalar(s).applyQuaternion(q).add(p);
    if (!fp) {
      // Solve only the two contacts at the stock. The joint curves take
      // the arm away from this reference and bring it back to meet it.
      at.lerp(target, ease(t, TAKE, CLEAR));
    } else if (t <= TAKE) {
      chest.localToWorld(bendA.set(-0.55, 0.13, 0.44));
      chest.localToWorld(bendB.set(-0.47, 0.57, 0.055));
      arc(at, at, bendA, bendB, pickup, ease(t, PULL, TAKE));
    } else if (t < CLEAR) {
      const u = ramp(t, TAKE, CLEAR);
      at.lerpVectors(pickup, high, u * u * (2 - u));
    } else {
      bendA.copy(high).addScaledVector(direction, 0.086 * s);
      fromEyes(root, neck, bendB.set(0.43, -0.035, -0.54), bendB);
      const u = ramp(t, CLEAR, SEAT);
      arc(at, high, bendA, bendB, target, u * (0.58 + u * (1.84 - 1.42 * u)));
    }
    // The travelling bolt pivots at the fingers, pointing out past the
    // right shoulder on the way forward, then parallel to its final pose.
    direction.subVectors(mouth, pickup).normalize();
    const k = ease(t, CLEAR - 0.008, SEAT - 0.038);
    direction.lerp(bendA.copy(FORWARD).applyQuaternion(q), k);
    direction.addScaledVector(bendB.set(-1, 0, 0).transformDirection(chest.matrixWorld), 0.75 * Math.sin(k * Math.PI)).normalize();
  }

  /** The free arm swings from the rail pose to the quiver, then over the shoulder.
   *  Keep the elbow on the outside all the way. Solving for a fist facing the
   *  quiver let the elbow change sides as the fist passed the shoulder. */
  private reachBehind(j: Joints, hand: Hand, t: number): void {
    const sh = j.shoulderR, el = j.elbowR, wrist = j.handR;
    const a = shoulderAngles(sh.quaternion, false);
    const w = wristAngles(this.turn.copy(wrist.quaternion).multiply(hand.vis.quaternion), false);
    const returning = t > TAKE;
    const lift = ease(t, TAKE, CLEAR);
    // The elbow leads on the way up and stays raised until the hand clears
    // the head. Overlap the lift and return so there is no stop at the top.
    const k = returning ? 1 - ease(t, CLEAR - 0.04, SEAT) : ease(t, PULL, TAKE);
    const swing = (start: number, guide: number, end: number) =>
      lerp(lerp(start, guide, k), lerp(guide, end, k), k);
    // In the chest frame, the last two keys put the centre of the fingers
    // on the fletching and then above it. Interpolate the turn separately
    // so the upper arm never takes the shorter route behind the back.
    const rad = Math.PI / 180;
    const elevation = swing(a.elevation, returning ? 104 : 79, lerp(134.2, 132, lift));
    const plane = swing(a.plane, returning ? 42 : 26, lerp(44, 38, lift));
    const twist = swing(a.rotation, returning ? 32 : 51, lerp(103, 105, lift));
    sh.quaternion.setFromAxisAngle(UP, plane * rad)
      .multiply(this.turn.setFromAxisAngle(FORWARD, -elevation * rad))
      .multiply(this.turn.setFromAxisAngle(UP, -(plane + twist) * rad));
    const rest = sh.userData.rest as Vec3;
    girdlePlace(rest, false, lerp(6, 8, lift), 0, this.up);
    sh.position.lerp(this.up, k);
    el.rotation.x = -rad * swing(-el.rotation.x / rad, returning ? 97 : 117, lerp(135, 100, lift));
    wristTurn(swing(w.pronation, 0, -15), swing(w.flexion, 0, lerp(-1, 9, lift)),
      swing(w.radial, 0, lerp(11, -13, lift)), false, wrist.quaternion);
    hand.vis.quaternion.identity();
  }

  /** Use the actual solved palm in transit. At either contact the quiver
   *  and the rail own the endpoint, so a constrained wrist cannot pop it. */
  private carriedBolts(hand: Hand, t: number, count: number, loaded: boolean): void {
    const { pinch, direction, local, pickup, target, pose } = this;
    hand.vis.localToWorld(fistAxisLocal(hand, 0.009, pinch));
    pinch.lerp(pickup, 1 - ease(t, TAKE, TAKE + 0.042));
    pinch.lerp(target, ease(t, SEAT - 0.043, SEAT));
    local.copy(pose.q).invert();
    pinch.sub(pose.p).applyQuaternion(local).divideScalar(this.group.getWorldScale(this.up).x);
    direction.applyQuaternion(local);
    pinch.addScaledVector(direction, HALF - PINCH);
    const fan = ease(t, CLEAR, SEAT);
    for (let i = 0; i < count; i++) {
      const offset = i - (count - 1) / 2;
      if (loaded && offset === 0) continue;
      const bolt = this.bolts[i];
      bolt.visible = true;
      bolt.quaternion.setFromUnitVectors(FORWARD, direction);
      bolt.position.copy(pinch);
      bolt.position.x += offset * lerp(0.01, 0.022, fan);
    }
  }

  /** Aim comes from the hero's shot. The carry and reload stay low in the view,
   *  and the arms come back up for a queued shot as its own draw starts. */
  animate(j: Joints, body: BodyShape, hand: Hand, quiver: Node, st: AnimState, fp: boolean, u: Vec3, aim: number,
    after: number, free: number, frame: (z: Vec3, cant: number, out: Quat, up: Vec3) => Quat,
    place: (pose: Pose, pole: Vec3) => void): void {
    const { root, chest } = j, { p, q } = this.pose;
    const a = st.action, elapsed = a?.loosed ?? 0;
    // Full Auto: its bolts away and the share of the next (`ActionState.beat`). The hands stay on their grips.
    const beat = a?.name === 'bow' ? a.beat : undefined, fired = beat !== undefined && beat >= 1, since = (beat ?? 0) % 1;
    this.boxed = Math.min(1, Math.max(0, this.boxed + (beat !== undefined ? st.dt / BOX.on : -st.dt / BOX.off)));
    this.box.visible = this.boxed > 0;
    this.box.position.y = BOX.y + BOX.drop * (1 - smooth(this.boxed));
    const kick = fired ? 0.32 * Math.sin(Math.min(1, since / 0.7) * Math.PI)
      : after < 0 ? 0 : Math.sin(Math.min(1, elapsed / 0.17) * Math.PI);
    // A shot begun with none on the rail starts with a fetch.
    const fetch = after < 0 ? a?.fetch ?? 1 : 1;
    const loaded = fetch < 1 && (st.nocked ?? 0) > 0;
    const t = after >= 0 ? after : fetch < 1 ? fetch : -1;
    // (the box feeds the next one under its lid: laid on the rail, a whole bolt popped up before his eyes at each shot)
    const count = fired ? 0 : after >= 0 ? 1 : a?.arrows ?? 1;
    const empty = st.nocked === 0 && a?.draw === undefined;
    const reach = ease(t, 0.07, 0.21) * (1 - ease(t, SEAT, 0.995));
    const shoulder = ease(t, PULL, TAKE) * (1 - ease(t, CLEAR, SEAT));
    const pull = fired ? ease(since, 0.12, 0.7) : t < 0 ? (empty ? 0 : 1) : loaded ? 1 :
      (after >= 0 ? 1 - ease(elapsed, 0, 0.045) : 0) + ease(t, 0.21, PULL);
    this.set(pull, t < 0 ? (empty ? 0 : count) : t >= SEAT ? count : loaded ? 1 : 0);
    const sway = st.move * (1 - aim) * Math.sin(st.phase);
    if (fp) {
      this.axis.set(0.14 + 0.012 * sway, -0.298, -0.485).lerp(this.at.set(0.032, -0.235, -0.52), aim);
      this.axis.x -= 0.07 * reach;
      this.axis.y += kick * 0.009 + 0.034 * reach;
      this.axis.z += kick * 0.044 - 0.042 * reach;
      fromEyes(root, j.neck, this.axis, p);
      toEyes(u, this.at);
      this.at.y = Math.min(0.28, Math.max(-0.22, this.at.y));
      this.axis.set(-0.23, -0.07, -1).lerp(this.at, aim);
      this.axis.y += kick * 0.088;
      dirFromEyes(root, this.axis.normalize(), this.axis);
      dirFromEyes(root, UP, this.up);
    } else {
      chest.localToWorld(p.set(0.106 + 0.012 * sway + 0.045 * shoulder, 0.015 + 0.017 * Math.abs(sway) - 0.055 * shoulder, 0.485 - 0.044 * reach));
      chest.getWorldPosition(this.at).addScaledVector(this.axis.crossVectors(UP, u).normalize(), -0.053 * root.scale.x)
        .addScaledVector(UP, 0.195 * root.scale.x).addScaledVector(u, (0.545 - kick * 0.046) * root.scale.x);
      p.lerp(this.at, aim);
      this.axis.set(0.36 + 0.04 * sway, -0.28, 1).transformDirection(chest.matrixWorld)
        .lerp(u, aim).addScaledVector(UP, kick * 0.09).normalize();
      this.up.copy(UP);
    }
    frame(this.axis, 0.13 * (1 - aim) + 0.15 * reach + 0.17 * shoulder, q, this.up);
    place(this.pose, this.pole.set(0.55, -1, -0.12).transformDirection(chest.matrixWorld));

    // Trace a loop outside the stock as the hand leaves the second grip, then
    // sweep back with the line. The other skills borrow this hand for gestures.
    this.contact = 1 - Math.max(reach, free);
    const arm = [j.shoulderR, j.elbowR, j.handR];
    if (free > 0) arm.forEach((n, i) => this.saved[i].copy(n.quaternion));
    const seat = ease(t, SEAT, 0.995);
    const x = -0.046 * reach * (1 - ease(t, PULL, TAKE)) - 0.097 * Math.sin(reach * Math.PI);
    const z = t >= SEAT ? BACK + PINCH : lerp(FRONT + end.z, BACK, pull);
    this.at.set(x, lerp(REAR_Y, TRACK + (t >= SEAT ? 0 : 0.016), reach), lerp(BACK, z, reach))
      .multiplyScalar(root.scale.x).applyQuaternion(q).add(p);
    const taking = t >= PULL && t < SEAT;
    const grasp = ease(t, TAKE - 0.054, TAKE) * (1 - ease(t, SEAT, SEAT + 0.048));
    if (taking) this.retrieve(j, quiver, t, fp);
    this.axis.copy(UP).applyQuaternion(q);
    // Tip the wrist around with the shaft. Open it to release before
    // circling clear of the side, back onto the rear handhold.
    if (taking && !fp) this.axis.lerp(this.bendA.set(0, 0, -1).applyQuaternion(q), ease(t, TAKE, CLEAR)).normalize();
    else if (taking) this.axis.lerp(this.bendA.copy(this.direction).negate(), ease(t, PULL, TAKE)).normalize();
    else if (t >= SEAT) this.axis.lerp(this.bendA.set(0, 0, -1).applyQuaternion(q), 1 - seat).normalize();
    j.shoulderR.getWorldPosition(this.up).sub(this.at).normalize();
    const radius = lerp(GRIP_R, 0.009, reach);
    fistReach(hand, this.axis, this.up, radius, this.wrist).negate().add(this.at);
    fistTurn(hand, this.axis, this.up, this.turn);
    const poleLift = fp ? shoulder : 0;
    const fit = solveArm(j, false, { wrist: this.wrist, hand: this.turn, pole: this.pole.set(-0.77, -1 + 1.66 * poleLift, -0.2 + 0.33 * poleLift).transformDirection(chest.matrixWorld),
      body: fp ? undefined : body, free: fp, girdle: reach > 0, shoulderW: 3 + 4 * shoulder, maxMove: st.dt ? 7 * st.dt : undefined,
      roll: { at: this.at, axis: this.axis, range: 1.1 + 0.45 * reach }, slant: SLANT,
      slantOnHandle: true, glide: 1 - Math.exp(-16 * st.dt), flexion: GRIPPED_FLEXION });
    updateJoints(root);
    this.up.copy(UP).applyQuaternion(j.handR.getWorldQuaternion(this.turn));
    hold(hand, this.axis, radius, this.up, fit.slant);
    // hold turns the visible palm after IK. Limit the combined wrist turn
    // before sampling the fingertips so the bolt follows the final pose.
    if (!fp) {
      this.turn.copy(j.handR.quaternion).multiply(hand.vis.quaternion);
      if (clampWrist(this.turn, false, this.local) > 0)
        j.handR.quaternion.copy(this.local).multiply(this.turn.copy(hand.vis.quaternion).invert());
      if (taking) this.reachBehind(j, hand, t);
    }
    const open = 0.46 * reach + 0.12 * shoulder;
    loosen(hand, open - 0.26 * grasp + 0.4 * free, (0.22 + 0.42 * reach) * (1 - 0.89 * grasp));
    if (taking && t >= TAKE) this.carriedBolts(hand, t, count, loaded);
    if (free > 0) {
      arm.forEach((n, i) => n.quaternion.slerp(this.saved[i], free));
      hand.vis.quaternion.slerp(this.turn.identity(), free);
    }
  }

  get gripped(): boolean { return this.contact > 0.99; }
}
