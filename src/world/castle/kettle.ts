// The keep ladle rests against the rim. Work back from the soup to the grip, then to the wrist.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fistReach, hold, loosen } from '../../entities/models/hands';
import { clamp, damp, smooth, TAU } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { add } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';
import { vessel } from './wares';

const up = new Vec3(0, 1, 0), elbow = new Vec3(1, -0.41, -0.1);
const belt = new Vec3(-0.275, 1.02, 0.171);
const ease = (t: number) => smooth(clamp(t, 0, 1));
const length = 0.61, handle = 0.013;

export class Kettle {
  private readonly roots: Node;
  private readonly ladle = new Node();
  private readonly scoop = new Node();
  private readonly at = new Vec3();
  private readonly axis = new Vec3();
  private readonly wrist = new Vec3();
  private readonly offset = new Vec3();
  private swirl = 0;
  private grip = 0;

  constructor(group: Node, mats: CastleMats) {
    const { ladle, scoop } = this;
    this.roots = group.getObjectByName('stew vegetables')!;
    ladle.name = 'cook ladle';
    group.add(ladle);
    add(ladle, shapes.cylinder(0.011, handle, 0.67, 9), mats.planks, 0, 0.24, 0);
    ladle.add(scoop);
    scoop.position.y = length;
    vessel(scoop, [[0, 0], [0.032, 0.005], [0.049, 0.023], [0.055, 0.041], [0.048, 0.041],
      [0.041, 0.026], [0.025, 0.013], [0, 0.011]], 0, -0.022, 0, mats.planks, 14);
    keepApart(ladle);
    this.position(0, 0, false);
  }

  get occupied(): boolean { return this.grip > 0; }

  private position(work: number, u: number, skim: boolean): void {
    const { at, ladle, scoop, axis } = this;
    this.roots.getWorldPosition(at);
    const turn = TAU * (skim ? u * 0.65 : u * 2) + 1.6;
    at.x += 0.024 + 0.105 * Math.cos(turn) * work;
    at.z += -0.084 + (0.084 - 0.128 * Math.sin(turn)) * work;
    at.y += -0.041 + (skim ? 0.037 : 0.009 * Math.sin(turn)) * work;
    axis.set(1 - 0.31 * work, 0.523 + 0.222 * work, -0.21).normalize();
    ladle.position.copy(at).addScaledVector(axis, length);
    ladle.quaternion.setFromUnitVectors(up, this.offset.copy(axis).negate());
    scoop.quaternion.copy(ladle.quaternion).invert();
  }

  reach(body: Body, { action, u }: Routine, doing: Doing, dt: number): void {
    const active = action === 'stir' || action === 'sample';
    const step = active ? Math.min(u, 1 - u) : 0;
    const work = ease((step - 0.14) / 0.08);
    this.swirl = damp(this.swirl, work * (action === 'stir' ? 1.12 : 0.38), work ? 3.4 : 1.8, dt);
    if (this.swirl > 0.001) this.roots.rotation.y += this.swirl * dt;
    if (action === 'season' || action === 'fan') doing.right = belt;
    if (!active && !this.grip) return;
    this.position(work, u, action === 'sample');
    this.grip = ease(step / 0.13);
    if (!active) return;
    const { wrist, axis } = this;
    fistReach(body.hands.R, axis, elbow, handle / body.root.scale.x, this.offset);
    body.root.worldToLocal(wrist.copy(this.ladle.position).sub(this.offset));
    // Return the right hand to the belt before the other passes over the pot.
    wrist.lerp(belt, 1 - this.grip);
    wrist.x -= Math.sin(Math.PI * this.grip) * 0.088;
    doing.right = wrist;
    doing.gripped = this.grip === 1;
    doing.lean = 0.3 + 0.12 * work;
    doing.turn *= 1 - this.grip;
    doing.look = this.at;
  }

  hand(body: Body): void {
    if (!this.grip) return;
    hold(body.hands.R, this.axis, handle / body.root.scale.x, elbow);
    loosen(body.hands.R, 1 - this.grip);
  }
}
