// A ladle belongs to its pot. Work back from the soup to the grip, then to the wrist.
import { Node, Quat, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistReach, hold, loosen } from '../../entities/models/hands';
import { clamp, damp, smooth, TAU } from '../../util';
import { keepApart } from '../rooms';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import { add } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { Sprinkle } from './sprinkle';
import { Stew } from './stew';
import { vessel } from './wares';

const belt = new Vec3(-0.275, 1.02, 0.171);
const apron = new Vec3(0.27, 1.06, 0.19);
const west = new Vec3(-1, 0, 0);
const surface = () => 0.984;
const ease = (t: number) => smooth(clamp(t, 0, 1));
const length = 0.61, handle = 0.013;

/** Carve the shoulder into the shaft. The last 45 mm turn down to meet
 * the lip, from the shallow resting angle right through the high scoop. */
function shaft() {
  const wood = shapes.lathe([
    [0, -0.095], [0.011, -0.095], [handle, -0.092], [0.011, 0.521],
    [0.012, 0.541], [0.013, 0.561], [0.01, 0.566], [0, 0.566],
  ].map(([r, y]) => new Vec2(r, y)), 10);
  const { position } = wood.attributes;
  for (let k = 0; k < position.count; k++) {
    const bend = Math.max(0, (position.getY(k) - 0.521) / 0.045);
    position.setZ(k, position.getZ(k) + 0.019 * bend * bend);
  }
  wood.computeVertexNormals();
  return wood;
}

export class Kettle {
  readonly stew?: Stew;
  private readonly roots?: Node;
  private readonly salt?: Node;
  private readonly grains?: Sprinkle;
  private readonly elbow = new Vec3(1, -0.41, -0.1);
  private readonly free = new Quat();
  private readonly ladle = new Node();
  private readonly scoop = new Node();
  private readonly at = new Vec3();
  private readonly axis = new Vec3();
  private readonly wrist = new Vec3();
  private readonly offset = new Vec3();
  private swirl = 0;
  private grip = 0;
  private readonly slant: number;

  constructor(group: Node, mats: CastleMats, private readonly camp?: Vec3) {
    const { ladle, scoop } = this;
    // The outdoor cook works across the rim, with the handle running
    // diagonally from the heel of his palm to the crook of his thumb.
    this.slant = camp ? -0.255 : 0;
    if (camp) {
      this.elbow.set(-1, 0.18, 0.38);
      this.roots = group.getObjectByName('camp vegetables');
    } else {
      this.roots = group.getObjectByName('stew vegetables')!;
      this.salt = group.getObjectByName('hearth salt')!;
      this.grains = new Sprinkle(group, mats, 'falling salt', 40);
    }
    ladle.name = 'cook ladle';
    group.add(ladle);
    add(ladle, shaft(), mats.planks).name = 'ladle shaft';
    ladle.add(scoop);
    scoop.position.y = length;
    vessel(scoop, [[0, 0], [0.032, 0.005], [0.049, 0.023], [0.055, 0.041], [0.048, 0.041],
      [0.041, 0.026], [0.025, 0.013], [0, 0.011]], 0, -0.022, 0, mats.planks, 14).name = 'ladle bowl';
    if (camp) {
      const broth = shapes.circle(0.044, 14).rotateX(-Math.PI / 2);
      add(scoop, broth, mats.leather, 0, 0.009, 0).name = 'ladle broth';
    } else this.stew = new Stew(this.roots!, scoop, mats);
    keepApart(ladle);
    this.position(0, 0, false);
  }

  private seasoning = false;
  get occupied(): boolean { return this.grip > 0 || this.seasoning; }

  private position(work: number, u: number, skim: boolean): void {
    const { at, ladle, scoop, axis } = this;
    const turn = TAU * u * (skim ? 0.65 : 2) + 1.6;
    if (this.camp) {
      // Stand west of the tripod. Stir on the near side of its hanging bail.
      at.copy(this.camp);
      at.x += -0.075 + (0.023 + 0.084 * Math.cos(turn)) * work;
      at.z += 0.137 + 0.071 * Math.sin(turn) * work;
      at.y += -0.066 + (skim ? 0.112 : 0.024 + 0.009 * Math.sin(turn)) * work;
      axis.set(-1, 0.68 + 0.36 * work, 0.095).normalize();
    } else {
      this.roots!.getWorldPosition(at);
      at.x += 0.024 + 0.105 * Math.cos(turn) * work;
      at.z += -0.084 + (0.084 - 0.128 * Math.sin(turn)) * work;
      at.y += -0.041 + (skim ? 0.05 : 0.009 * Math.sin(turn)) * work;
      axis.set(1 - 0.31 * work, 0.523 + 0.222 * work, -0.21).normalize();
    }
    ladle.position.copy(at).addScaledVector(axis, length);
    // Local Y aims from the grip to the bowl, local Z down toward its rim.
    ladle.rotation.set(Math.acos(axis.y), Math.atan2(axis.x, axis.z), Math.PI, 'YXZ');
    scoop.quaternion.copy(ladle.quaternion).invert();
  }

  reach(body: Body, { action, u, duration }: Routine, doing: Doing, dt: number): void {
    const active = action === 'stir' || action === 'sample';
    const step = active ? Math.min(u, 1 - u) : 0;
    const work = ease((step - 0.14) / (this.camp ? 0.185 : 0.08));
    const speed = action === 'stir' ? (this.camp ? 0.74 : 1.12) : 0.38;
    this.swirl = damp(this.swirl, work * speed, work ? 3.4 : 1.8, dt);
    if (this.roots && this.swirl > 0.001) this.roots.rotation.y += this.swirl * dt;
    if (action === 'season' || action === 'fan') doing.right = belt;
    if (active) doing.left = apron;
    this.seasoning = action === 'season' && !!this.grains;
    if (!this.seasoning) this.grains?.clear();
    if (!active && !this.grip) {
      if (this.swirl > 0.001) this.stew?.stir(0, false, dt);
      return;
    }
    // At the tripod make one lazy circuit, then a shorter finishing
    // scrape. Never hurry through two turns in the short second visit.
    const pace = this.camp ? (action === 'sample' ? 0.67 : duration > 5 ? 0.65 : 0.38) : 1;
    this.position(work, u * pace, action === 'sample');
    this.stew?.stir(work, action === 'sample', dt);
    this.grip = ease(step / 0.13);
    if (!active) return;
    const { wrist, axis } = this;
    fistReach(body.hands.R, axis, this.elbow, handle / body.root.scale.x, this.offset, this.slant);
    body.root.worldToLocal(wrist.copy(this.ladle.position).sub(this.offset));
    // Return the right hand to the belt before the other passes over the pot.
    wrist.lerp(belt, 1 - this.grip);
    wrist.x -= Math.sin(Math.PI * this.grip) * 0.088;
    doing.right = wrist;
    doing.gripped = this.grip === 1;
    doing.lean = 0.3 + (this.camp ? 0.064 : 0.12) * work;
    doing.turn *= 1 - this.grip;
    doing.look = this.at;
  }

  season(body: Body, u: number, doing: Doing): void {
    const { at, wrist, offset } = this;
    const take = ease(u / 0.19), across = ease((u - 0.29) / 0.19);
    const sweep = ease((u - 0.49) / 0.29);
    this.salt!.localToWorld(at.set(0, 0.061, 0));
    this.roots!.getWorldPosition(offset);
    offset.x += 0.162 - 0.074 * Math.sin(Math.PI * sweep);
    offset.y += 0.342 + Math.sin(TAU * sweep * 3) * 0.018;
    offset.z += 0.119 - 0.204 * sweep;
    at.lerp(offset, across).y += 0.074 * Math.sin(Math.PI * across);
    wrist.set(-grip.y, -grip.z, -grip.x).multiplyScalar(body.root.scale.x * body.hands.L.vis.scale.x).add(at);
    body.root.worldToLocal(wrist);
    const weight = take * ease((1 - u) / 0.15);
    wrist.lerp(apron, 1 - weight).y += 0.045 * Math.sin(Math.PI * weight);
    doing.left = wrist;
    doing.lean = 0.25 + 0.27 * weight;
    doing.turn = 0.23 * take * (1 - across);
    doing.look = at;
  }

  hand(body: Body, routine: Routine): void {
    if (this.seasoning) {
      const { u } = routine;
      const rub = u > 0.49 ? 0.2 * Math.sin(TAU * u * 6) ** 2 : 0;
      const hand = body.hands.L;
      this.free.copy(hand.vis.quaternion);
      fingertips(hand, west, ease((u - 0.13) / 0.09) * ease((0.86 - u) / 0.08) * (1 - rub));
      hand.vis.quaternion.slerp(this.free, 1 - ease(u / 0.16) * ease((1 - u) / 0.14));
      this.grains!.release(body.hands.L, routine, 0.49, 0.77, 0.91, surface);
    }
    if (!this.grip) return;
    const hand = body.hands.R;
    this.free.copy(hand.vis.quaternion);
    hold(hand, this.axis, handle / body.root.scale.x, this.elbow, this.slant);
    hand.vis.quaternion.slerp(this.free, 1 - this.grip);
    // Keep a relaxed curl on the way to and from the shaft. Fully
    // straightening all four fingers on first approach flicked them open.
    loosen(hand, 0.68 * (1 - this.grip));
  }
}
