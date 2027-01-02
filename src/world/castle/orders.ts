// Isolde at the castellan's table. Both the nib and the ledger are measured in the ward frame.
import { PLACES } from '../../data/castle';
import { groundAt } from '../../data/castlePlan';
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, loosen, poseHand, seatHeld } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import { swell } from './bound';
import { DESK, passRoad } from './castellan';
import type { Body, Doing } from './folk';
import { palm, restOn } from './handwork';
import { Quill } from './quill';
import type { CastleMats } from './mats';
import { TurningPage } from './register';
import type { Routine } from './routine';

const x = PLACES.table.x + 0.38, z = PLACES.table.z + DESK.out + 0.2;
const y = groundAt(PLACES.table.x, PLACES.table.z) + DESK.top;
const spot = ([across, out]: readonly [number, number], height: number) =>
  new Vec3(PLACES.table.x + across, y + height, PLACES.table.z + DESK.out + out);
const ink = spot(DESK.ink, 0.05), base = spot(DESK.seal, 0), wax = spot(DESK.wax, 0.011);
const ease = (n: number) => smooth(clamp(n, 0, 1));
const vertical = new Vec3(0, -1, 0), parked = new Vec3(0.16, -1, 0.19).normalize();
const writing = new Vec3(-0.35, -1, -0.39).normalize();
const up = new Vec3(0, 1, 0), forward = new Vec3(0, 0, -1);
// Thumb towards the pommel, fingers around the neck under the leather cap.
// The die points down, opposite to the thumb. Keep the wrist towards the elbow.
const SEAL_NECK = 0.022, SEAL_RADIUS = 0.017;
const towardsElbow = new Vec3(-0.48, 0.3, 1);
const deskOrigin = spot([0, 0], -DESK.top);
const direction = new Vec3(-0.63, -0.81, -0.52).normalize();
const palmUp = up.clone().projectOnPlane(direction).normalize();

/** Turn the palm down as the elbow opens. Use the measured length of the
 * posed index, including its pad, so the finger rests on the line itself. */
class MapWork {
  private readonly tip = new Vec3();
  private readonly offset = new Vec3();
  private readonly wrist = new Vec3();
  private readonly home = new Quat();
  private amount = 0;

  private point(body: Body): void {
    const hand = body.hands.L;
    poseHand(hand, 0.84, 0.067);
    for (const j of hand.f[0].j) j.rotation.x = 0.084;
    palm(hand, direction, palmUp, 1);
  }

  reach(body: Body, u: number, left: Vec3, doing: Doing): void {
    const { tip, offset, wrist } = this;
    const lift = this.amount = ease(Math.min(u, 1 - u) / 0.268);
    const along = ease((u - 0.295) / 0.41);
    const route = 0.712 + 0.25 * along;
    passRoad(route, tip).add(deskOrigin);
    this.point(body);
    const index = body.hands.L.f[0];
    const end = index.j[2];
    end.localToWorld(offset.set(0, -index.len[2], 0));
    offset.sub(body.j.handL.getWorldPosition(wrist));
    tip.y += 0.0034 + index.r * wrist.setFromMatrixScale(end.matrixWorld).x;
    left.lerp(wrist.copy(tip).sub(offset), lift).y += 0.084 * Math.sin(Math.PI * lift);
    doing.left = body.root.worldToLocal(left);
    doing.look = tip;
    doing.turn = 0.08 + 0.04 * lift;
    // Settle back as the fingertip comes closer to the book. Keeping
    // the shoulder over the far bend forces a sharp wrist on the return.
    doing.lean += (0.252 - 0.129 * along) * lift;
    doing.roll = (-0.221 + 0.121 * along) * lift;
  }

  hands(body: Body): void {
    const hand = body.hands.L;
    if (this.amount < 1) {
      palm(hand, forward, up, 1);
      this.home.copy(hand.vis.quaternion);
    }
    this.point(body);
    if (this.amount < 1) {
      hand.vis.quaternion.slerp(this.home, 1 - this.amount);
      loosen(hand, 1 - this.amount);
    }
  }
}

export class Orders {
  private readonly map: MapWork;
  private tracing = false;
  private readonly leaf: TurningPage;
  private turning = false;
  private readonly pen: Node;
  private readonly quill = new Quill();
  private writing = false;
  private pinch = 0;
  private sealGrip = 0;
  private lifting = false;
  private readonly open = new Quat();
  private readonly seal: Node;
  private readonly wax: Node;
  private readonly star: Node;
  private readonly gaze = new Vec3();
  private readonly release = new Vec3();
  private tool?: Node;
  private radius = 0;
  private readonly point = new Vec3();
  private readonly axis = new Vec3();
  private readonly elbow = new Vec3(0.3, 0.22, 1);
  private readonly offset = new Vec3();
  private readonly wrist = new Vec3();
  private readonly left = new Vec3();
  private readonly surface = { at: new Vec3(x - 0.125, y + swell(0.5), z + 0.104), normal: up };
  private readonly edge = { at: spot([0.586, 0.446], 0), normal: up };
  private resting = 0;
  private support = 0;

  /** A conversation can catch her reaching or releasing while the tool is still on the table. */
  get attending(): boolean {
    return this.writing || this.tracing || this.turning || this.lifting || this.sealGrip > 0;
  }

  // The bell cannot split a sheet from its signature. Leave once both
  // hands have cleared the fresh page and the desk clocks have stopped.
  get occupied(): boolean { return this.attending; }

  constructor(body: Body, ward: Node, mats: CastleMats) {
    this.map = new MapWork();
    this.leaf = new TurningPage(body, new Vec3(x, y, z), 0.25, 0.36, ward, mats, ['Gate clear', 'Watch set']);
    this.pen = body.root.getObjectByName('writing quill')!;
    this.seal = body.root.getObjectByName('signet')!;
    this.wax = ward.getObjectByName('sealing wax')!;
    this.star = ward.getObjectByName('pressed star')!;
    for (const tool of [this.pen, this.seal]) {
      ward.add(tool);
      keepApart(tool);
      tool.scale.setScalar(body.root.scale.y);
    }
    this.park();
  }

  private park(): void {
    this.pen.position.copy(ink).addScaledVector(parked, -0.16 * this.pen.scale.y);
    this.pen.quaternion.setFromUnitVectors(up, parked);
    this.seal.position.copy(base).addScaledVector(vertical, -0.084 * this.seal.scale.y);
    this.seal.quaternion.setFromUnitVectors(up, vertical);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): boolean {
    if (this.tool) this.park();
    this.tool = undefined;
    this.writing = action === 'write' || action === 'read';
    this.support = action === 'write' ? ease(u / 0.065) : 1;
    this.sealGrip = action === 'stamp' ? ease(Math.min(u, 1 - u) / 0.08) : 0;
    this.lifting = action === 'stamp' && u < 0.08;
    this.leaf.visible = this.turning = action === 'turnPage';
    this.tracing = action === 'trace';
    if (!this.tracing && !this.turning && action !== 'write' && action !== 'read' && action !== 'stamp') return false;
    const { axis, point, offset, wrist, elbow, gaze } = this;
    doing.lean = 0.39;
    doing.turn = 0.08;
    doing.look = gaze;
    const scale = body.root.scale.y * body.hands.L.vis.scale.x;
    this.left.copy(this.surface.at).y += 0.043 * scale;
    this.left.z += 0.104 * scale;
    // Turn the palm above the book before lowering it to support the first line.
    this.left.y += 0.078 * (1 - this.support);
    doing.gripped = true;
    this.resting = 0;
    if (this.tracing || this.turning) {
      this.resting = this.tracing ? ease(u / 0.16) : 1;
      wrist.copy(this.edge.at).y += 0.043 * scale;
      wrist.z += 0.104 * scale;
      if (this.resting < 1) {
        fistReach(body.hands.R, up, towardsElbow, SEAL_RADIUS, offset);
        wrist.lerp(this.release.copy(this.seal.position).sub(offset), 1 - this.resting);
        wrist.y += (0.085 + SEAL_NECK * this.seal.scale.y) * (1 - this.resting) + 0.082 * Math.sin(Math.PI * this.resting);
      }
    }
    if (this.tracing) {
      doing.right = body.root.worldToLocal(wrist);
      this.map.reach(body, u, this.left, doing);
      return true;
    }
    if (this.turning) {
      gaze.copy(this.surface.at);
      this.leaf.move(body, u, this.left, gaze, doing);
      this.leaf.withdraw(body, wrist, -1);
      doing.right = body.root.worldToLocal(wrist);
      this.resting = ease((1 - u) / 0.12);
      doing.left = body.root.worldToLocal(this.left);
      return true;
    }
    this.tool = action === 'stamp' ? this.seal : this.pen;
    const stamping = this.tool === this.seal;
    this.radius = stamping ? SEAL_RADIUS : 0.004;
    if (action === 'write') {
      this.pinch = ease((u - 0.016) / 0.03);
      this.leaf.ink.write(point, u);
      axis.copy(writing);
      if (u < 0.088) {
        const pick = ease((u - 0.048) / 0.04);
        point.lerp(ink, 1 - pick).y += 0.079 * Math.sin(Math.PI * pick);
        axis.lerp(parked, 1 - pick).normalize();
        if (!pick) this.tool = undefined;
      }
      gaze.copy(point);
      this.wax.scale.set(0.84, 1.5, 0.84);
      this.star.visible = false;
    } else if (action === 'read') {
      // Set the nib back in the ink. Check the totals before moving to the signet.
      this.leaf.ink.write(point, 1);
      const put = ease((u - 0.042) / 0.224);
      const lift = ease(u / 0.094) * ease((0.32 - u) / 0.098);
      point.lerp(ink, put).y += 0.082 * lift;
      axis.copy(writing).lerp(parked, put).normalize();
      this.pinch = ease((0.415 - u) / 0.087);
      gaze.set(x + 0.146 * Math.cos(u * Math.PI * 3), y, z + 0.085);
      if (u > 0.32) this.tool = undefined;
    } else {
      const over = ease((u - 0.16) / 0.22) * ease((0.84 - u) / 0.22);
      const lift = ease((u - 0.085) / 0.132) * ease((0.915 - u) / 0.132);
      const press = ease((u - 0.31) / 0.118) * ease((0.69 - u) / 0.118);
      point.copy(base).lerp(wax, over).y += 0.123 * lift * (1 - press);
      axis.copy(vertical);
      gaze.copy(wax);
      doing.lean += 0.075 * over;
      const force = ease((u - 0.402) / 0.026);
      this.wax.scale.set(0.84 + 0.16 * force, 1.5 - 0.5 * force, 0.84 + 0.16 * force);
      this.star.visible = u > 0.584;
      if (u < 0.08 || u > 0.92) this.tool = undefined;
    }
    if (!stamping) {
      this.quill.reach(body, point, axis, wrist);
      const clear = action === 'read' ? ease((u - 0.39) / 0.22) : 1 - this.pinch;
      wrist.y += 0.05 * clear;
      wrist.z += 0.096 * clear;
      if (action === 'read') {
        // Lay the free palm on the near edge while checking the columns.
        // Move around the planted pen before reaching for the seal.
        const lower = ease((u - 0.468) / 0.27);
        this.resting = ease((u - 0.516) / 0.195);
        offset.copy(this.edge.at).y += 0.043 * scale;
        offset.z += 0.104 * scale;
        wrist.lerp(offset, lower).y += 0.04 * Math.sin(Math.PI * lower);
        this.release.copy(wrist);
      }
    } else {
      elbow.copy(towardsElbow);
      fistReach(body.hands.R, up, elbow, this.radius, offset);
      wrist.copy(point).addScaledVector(up, (0.084 + SEAL_NECK) * body.root.scale.y).sub(offset);
      const approach = ease(u / 0.08);
      wrist.lerp(this.release, 1 - approach);
      wrist.y += 0.085 * (Math.sin(Math.PI * approach) + ease((u - 0.92) / 0.08));
    }
    doing.right = body.root.worldToLocal(wrist);
    doing.left = body.root.worldToLocal(this.left);
    return true;
  }

  hands(body: Body): void {
    const { tool, axis, elbow, radius } = this;
    if (this.writing && this.resting < 1) this.quill.pose(body, tool, axis, this.pinch);
    else if (this.lifting && this.sealGrip < 0.12) restOn(body.hands.R, forward, this.edge);
    else if (this.sealGrip) {
      const hand = body.hands.R;
      if (this.lifting) palm(hand, forward, up, 1);
      this.open.copy(hand.vis.quaternion);
      hold(hand, up, radius, elbow);
      if (tool) {
        tool.quaternion.setFromUnitVectors(up, axis);
        seatHeld(hand, tool, radius);
        body.j.handR.localToWorld(tool.position).addScaledVector(axis, SEAL_NECK * tool.scale.y);
      } else {
        hand.vis.quaternion.slerp(this.open, 1 - this.sealGrip);
        loosen(hand, 0.72 * (1 - this.sealGrip));
      }
    }
    if (this.tracing) this.map.hands(body);
    else if (this.turning) this.leaf.hands(body);
    else restOn(body.hands.L, forward, this.surface, this.support);
    if (this.resting) restOn(body.hands.R, forward, this.edge, this.resting);
  }
}
