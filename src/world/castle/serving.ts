// A silver pitcher with a poured lip, a scrolled handle and one napkin on the bearing arm.
import { SERVING_CUP } from '../../data/castleKeep';
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistReach, hold, poseHand, seatHeld } from '../../entities/models/hands';
import { clamp, smooth, TAU } from '../../util';
import { Laid } from './eased';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';
import { fine } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { DRAPE, TableService } from './tableService';
import { bent, vessel, type Profile } from './wares';

/** how often the linen's weave repeats (a metre) */
const WOVEN = 1.6;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** His free wrist across his waist, out of the pitcher's way (his own frame, m). */
export const NAPKIN = V(-0.06, 1.12, 0.25);
export const PITCHER = V(0.35, 1.115, 0.135);
/** the pitcher's middle, before the hand that has its handle (m) */
const BELLY = 0.1;
/** how far off the forearm's bone the napkin lies, over his sleeve (m) */
const REST = 0.066;

/** The pitcher with the handle upright along Y and a pinched lip projecting beyond its rim. */
export function pitcher(jug: Node, mats: CastleMats): void {
  const outside: Profile = [
    [0, -0.12], [0.05, -0.12], [0.054, -0.112], [0.04, -0.1], [0.044, -0.092], [0.07, -0.072], [0.084, -0.04], [0.085, -0.01],
    [0.074, 0.03], [0.054, 0.062], [0.047, 0.084], [0.05, 0.106], [0.06, 0.13], [0.056, 0.13], [0.045, 0.1], [0.05, 0.05], [0, 0.03],
  ];
  const body = vessel(jug, outside, 0, 0, BELLY, mats.pewter, 28);
  // (its lip pinched and drawn out ahead)
  const { position } = body.geometry.attributes;
  for (let k = 0; k < position.count; k++) {
    const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
    const drawn = Math.max(0, (y - 0.085) / 0.045) * Math.max(0, z / 0.06) ** 3;
    position.setXYZ(k, x * (1 - 0.45 * drawn), y + drawn * 0.006, z + drawn * 0.012);
  }
  body.geometry.computeVertexNormals();
  for (const [r, y, thick] of [[0.0855, -0.022, 0.0032], [0.0545, 0.064, 0.0036], [0.052, -0.113, 0.0036]]) {
    fine(add(jug, shapes.torus(r, thick, 6, 28).rotateX(Math.PI / 2), mats.gold, 0, y, BELLY));
  }
  // (its handle: out from the neck, down through the fist, and curled in on the belly; a rest for the thumb)
  bent(jug, [V(0, 0.078, 0.052), V(0, 0.082, 0.022), V(0, 0.056, 0.002), V(0, 0.018, 0), V(0, -0.03, 0.002), V(0, -0.052, 0.014), V(0, -0.046, 0.026)],
    0.0088, mats.pewter, 22, 8);
  fine(add(jug, shapes.sphere(0.011, 9, 7), mats.gold, 0, 0.087, 0.016)).scale.set(1, 0.6, 1.3);
}

const ease = (n: number) => smooth(clamp(n, 0, 1));
const up = V(0, 1, 0), across = V(1, 0, 0);
export const SPOUT = V(0, 0.136, BELLY + 0.072);

/** Aim the pitcher from its actual lip. Leave each cup full and just check it on later rounds. */
export class HallService {
  private readonly jug: Node;
  private readonly stream: Node;
  private readonly cups: Node[];
  private readonly setting: TableService;
  private readonly drape: ReturnType<typeof napkin>;
  private wiping = false;
  private cup?: Node;
  private filling = false;
  private readonly aim = new Vec3();
  private readonly axis = new Vec3();
  private readonly grip = new Vec3();
  private readonly offset = new Vec3();
  private readonly rotate = new Quat();
  private readonly yaw = new Quat();
  private readonly elbow = new Vec3();
  private readonly lip = new Vec3();
  private readonly water = new Vec3();
  private readonly base = { at: new Vec3(), normal: V(0, -1, 0) };
  private readonly fingers = new Vec3();
  private readonly other = new Vec3();
  private inspecting = false;
  private support = 0;
  occupied = false;

  constructor(body: Body, room: Node, mats: CastleMats) {
    this.setting = new TableService(room, body);
    this.drape = napkin(body, mats);
    this.jug = body.root.getObjectByName('serving pitcher')!;
    this.stream = body.root.getObjectByName('pouring water')!;
    this.cups = ['west', 'east'].map(side => room.getObjectByName(side + ' cup')!);
  }

  linen(serving: boolean): void {
    const { setting } = this;
    this.drape(serving && this.wiping ? setting.carrying : 0, setting.flat, setting.centre);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): boolean {
    this.occupied = false;
    this.wiping = action === 'wipe';
    if (this.wiping) {
      this.cup = undefined;
      this.setting.reach(body, u, doing, NAPKIN);
      this.occupied = this.setting.occupied;
      return true;
    }
    this.inspecting = action === 'knot';
    if (this.inspecting) {
      this.checkHandle(body, u, doing);
      return true;
    }
    if (action === 'inspect') {
      // Check both sides of the drinking rim without touching it. Keep the jug out of his sightline.
      const lean = ease(u / 0.25) * ease((1 - u) / 0.25);
      const across = ease((u - 0.24) / 0.52) - 0.5;
      this.cups[1].getWorldPosition(this.aim);
      this.aim.x += across * 0.08;
      this.aim.y = SERVING_CUP.level;
      doing.look = this.aim;
      doing.right = NAPKIN;
      doing.left = this.grip.copy(PITCHER);
      doing.left.x += 0.088 * lean;
      doing.left.z -= 0.038 * lean;
      doing.lean = 0.08 + 0.28 * lean;
      doing.turn = 0.19 * lean;
      doing.roll = 0.09 * lean * across;
      doing.nod = 0.24 * lean;
      // Counter the sideways turn of the tilted head as he bends over the cup.
      doing.glance = -0.13 * lean;
    }
    if (action !== 'serve') {
      this.cup = undefined;
      return false;
    }
    if (!this.cup) {
      this.cup = this.cups[Number(body.root.position.x > 0)];
      this.filling = this.cup.position.y < SERVING_CUP.level - 0.003;
    }
    const { axis, aim, offset, grip, rotate } = this;
    const out = ease(u / 0.21) * ease((1 - u) / 0.21);
    const tilt = (this.filling ? 1.235 : 0.22) * ease((u - 0.14) / 0.2) * ease((0.86 - u) / 0.2);
    // The lip still points across the handle after the stream stops. Finish
    // turning it back to the walking grip, even when checking a full cup.
    this.occupied = out > 0.01;
    this.cup.getWorldPosition(aim);
    doing.look = aim;
    doing.lean = 0.08 + out * (this.filling ? 0.245 : 0.16);
    doing.turn = 0.05 * out;
    // Bring the handle out to his left. Pour across his palm instead of bending the wrist backward.
    rotate.setFromAxisAngle(across, tilt).premultiply(this.yaw.setFromAxisAngle(up, Math.PI - 1.24 * out));
    axis.copy(up).applyQuaternion(rotate);
    this.elbow.set(0.19 - 0.34 * out, -0.26, 1);
    fistReach(body.hands.L, axis, this.elbow, 0.013, offset);
    grip.copy(SPOUT).applyQuaternion(rotate).multiplyScalar(-body.root.scale.y).add(aim).sub(offset);
    grip.y += SERVING_CUP.level - aim.y + 0.093 + 0.205 * (1 - tilt / 1.235);
    grip.z += 0.008;
    doing.left!.lerp(body.root.worldToLocal(grip), out);
    doing.left!.y += 0.063 * Math.sin(Math.PI * out);
    doing.gripped = true;
    return true;
  }

  /** Lift it before sliding the right palm under the foot. Turn the handle to see both joints. */
  private checkHandle(body: Body, u: number, doing: Doing): void {
    const { axis, rotate, grip, offset, elbow, other, fingers, base } = this;
    const lift = ease(u / 0.29) * ease((1 - u) / 0.29);
    const slide = ease((u - 0.14) / 0.22) * ease((0.86 - u) / 0.22);
    const turn = -lift * (0.74 + 0.44 * Math.sin(TAU * (u - 0.31)));
    this.support = ease((u - 0.17) / 0.19) * ease((0.83 - u) / 0.19);
    this.occupied = lift > 0.05;
    axis.copy(up);
    rotate.setFromAxisAngle(up, body.root.rotation.y + turn);
    // Keep the foot steady while the handle turns around it.
    body.root.localToWorld(base.at.set(0.056, 1.198, 0.412));
    grip.set(0, 0.12, -BELLY).applyQuaternion(rotate).multiplyScalar(body.root.scale.y).add(base.at);
    elbow.set(0.29, 0, -1).transformDirection(body.root.matrixWorld);
    fistReach(body.hands.L, axis, elbow, 0.013, offset);
    doing.left = body.root.worldToLocal(grip.sub(offset)).lerp(PITCHER, 1 - lift);
    const scale = body.root.scale.y * body.hands.R.vis.scale.x;
    fingers.set(0.78, 0, 0.62).transformDirection(body.root.matrixWorld);
    other.copy(base.at).addScaledVector(fingers, -0.174 * scale).y -= 0.043 * scale;
    doing.right = body.root.worldToLocal(other).lerp(NAPKIN, 1 - slide);
    other.y -= 0.105 * Math.sin(Math.PI * slide);
    doing.look = body.root.localToWorld(this.aim.copy(grip));
    doing.lean = 0.115 * lift;
    doing.turn = -0.08 * lift;
    doing.gripped = true;
  }

  hands(body: Body, u: number): void {
    if (this.wiping) return this.setting.hands(body);
    const { axis, jug, stream, water, lip, cup } = this;
    body.j.handL.getWorldQuaternion(jug.quaternion).invert().multiply(this.rotate);
    hold(body.hands.L, axis, 0.013, this.elbow);
    seatHeld(body.hands.L, jug, 0.013);
    if (this.inspecting) {
      // After the foot is steady, open the free hand for the greeting
      // as it comes back to the waist, before the arm starts to rise.
      if (u > 0.83) {
        const release = ease((u - 0.83) / 0.17);
        poseHand(body.hands.R, 0.46 + 0.045 * Math.sin(TAU * u + 1) - 0.355 * release, 0.115 * (1 + release));
      }
      if (this.support) restOn(body.hands.R, this.fingers, this.base, this.support);
      return;
    }
    if (!cup || !this.filling || u < 0.3) return;
    const fraction = ease((u - 0.3) / 0.4);
    cup.position.y = SERVING_CUP.level - 0.045 * (1 - fraction);
    // Match the taper of the silver bowl, then the much shallower flare up to the rim.
    const high = cup.position.y - 0.85;
    cup.scale.setScalar(high < 0.085 ? 0.054 * (high - 0.06) / 0.025 : 0.054 + 0.005 * (high - 0.085) / 0.036);
    if (u >= 0.7) return;
    body.root.worldToLocal(jug.localToWorld(lip.copy(SPOUT)));
    body.root.worldToLocal(cup.getWorldPosition(water));
    stream.visible = true;
    stream.position.copy(lip).lerp(water, 0.5);
    const radius = ease((u - 0.3) / 0.048) * ease((0.7 - u) / 0.048);
    stream.scale.set(radius, lip.distanceTo(water), radius);
    stream.quaternion.setFromUnitVectors(up, lip.sub(water).normalize());
  }
}

/** Take the same linen from the pitcher arm and fold the ends under the working palm. */
function napkin(body: Body, mats: CastleMats) {
  const { elbowL } = body.j;
  const long = body.j.P.foreL;
  const over = new Node();
  over.name = 'service linen';
  body.root.add(over);
  const [linen, hem] = [new Laid(), new Laid()];
  const across = 8, half = 0.085;
  for (const [side, drop] of [[1, 0.191], [-1, 0.173]]) {
    let before: number[] = [];
    for (let row = 0; row <= 7; row++) {
      // (three rows round the arm, then falling, its folds deeper as it falls)
      const turn = Math.min(1, row / 3) * (Math.PI / 2);
      const fallen = Math.max(0, row - 3) / 4;
      const line = Array.from({ length: across + 1 }, (_, k) => {
        const share = k / across - 0.5;
        const fold = Math.cos(share * TAU * 2.5 + side) * 0.011 * fallen;
        const at = V(share * 2 * half * (1 - 0.16 * fallen), Math.cos(turn) * REST - fallen * drop, side * (Math.sin(turn) * REST + fold + 0.004 * fallen));
        return linen.corner(at, V(-Math.sin(share * TAU * 2.5 + side) * 0.5 * fallen, Math.cos(turn), side * Math.sin(turn) + 0.001),
          share * half * 2 * WOVEN, (row / 7) * drop * WOVEN);
      });
      if (row) for (let k = 0; k < across; k++) linen.quad(before[k], before[k + 1], line[k + 1], line[k], V(0, row < 3 ? 1 : 0, side));
      before = line;
    }
    for (let k = 0; k < across; k++) {
      const foot = [k / across - 0.5, (k + 1) / across - 0.5].map((share) => V(share * 2 * half * 0.84, -drop + 0.018,
        side * (REST + 0.004 + Math.cos(share * TAU * 2.5 + side) * 0.011 + 0.0016)));
      const corners = [foot[0], foot[1], foot[1].clone().setY(-drop + 0.008), foot[0].clone().setY(-drop + 0.008)].map((at) => hem.corner(at, V(0, 0, side),
        at.x * 4, at.y * 4));
      hem.quad(corners[0], corners[1], corners[2], corners[3], V(0, 0, side));
    }
  }
  const cloth = add(over, linen.geometry(), mats.canvas);
  cloth.name = 'napkin';
  const stripe = add(over, hem.geometry(), mats.blue);
  const layers = [cloth, stripe].map(mesh => {
    const { position } = mesh.geometry.attributes;
    const loose = position.array.slice();
    const folded = loose.slice();
    for (let i = 0; i < position.count; i++) {
      const side = i < position.count / 2 ? 1 : -1;
      const row = mesh === cloth ? Math.floor(i / (across + 1)) % 8 : 4;
      folded[i * 3 + 1] = REST - (row < 5 ? 0 : 0.021 / body.root.scale.y) + (mesh === stripe ? 0.001 : 0);
      folded[i * 3 + 2] = side * (mesh === cloth ? [0, 0.022, 0.043, 0.063, 0.082, 0.082, 0.042, 0][row] : (i % 4 < 2 ? 0.065 : 0.074));
    }
    return { mesh, position, loose, folded };
  });
  const at = new Vec3(), along = new Vec3(), upright = new Quat(), square = new Quat();
  let previous = 0;
  return (carried: number, flat: number, centre: Vec3) => {
    if (!carried) flat = 0;
    body.root.worldToLocal(elbowL.localToWorld(at.set(0, -long * DRAPE, 0)));
    body.root.worldToLocal(elbowL.localToWorld(along.set(0, -long, 0))).sub(at).setY(0);
    over.position.copy(at);
    over.quaternion.copy(upright.setFromAxisAngle(over.up, Math.atan2(-along.z, along.x)));
    if (carried) {
      body.root.worldToLocal(at.copy(centre)).y -= REST;
      over.position.lerp(at, carried);
      over.quaternion.slerp(square, flat);
    }
    if (flat === previous) return;
    previous = flat;
    for (const { mesh, position, loose, folded } of layers) {
      for (let i = 0; i < loose.length; i++) position.array[i] = loose[i] + (folded[i] - loose[i]) * flat;
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.attributes.normal.needsUpdate = true;
    }
  };
}
