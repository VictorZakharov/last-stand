// A pinch from the sieve, rubbed out over the loaf. Each fleck leaves the moving fingertips once.
import { InstancedMesh, Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, damp, smooth, TAU } from '../../util';
import { SENT } from './dayBook';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import type { Meal } from './kitchenIssue';
import { add } from './kit';
import type { CastleMats } from './mats';
import type { Routine } from './routine';

import { Sprinkle } from './sprinkle';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const forward = new Vec3(0, 0, 1);
const spots = 32;
// The last flecks fall for about a quarter second. Open the fingers after
// that, leaving a beat to depart before reaching for the roller at 0.8.
const open = 0.78;

/** Flecks cling to the two raised folds of the rolled sleeve (limbwear.ts). */
function cuff(body: Body, mats: CastleMats, side: number): InstancedMesh {
  const { j } = body;
  const y = -j.P.upperL + 0.062;
  const radius = 0.07 - 0.025 * (y / (-j.P.upperL - j.P.foreL + 0.012)) ** 0.8;
  const marks = new InstancedMesh(shapes.sphere(1, 6, 4), mats.page, spots);
  const matrix = new Mat4(), axis = new Vec3(0, 1, 0), at = new Vec3(), size = new Vec3(), turn = new Quat();
  for (let i = 0; i < spots; i++) {
    const a = 0.52 * side + Math.floor(i / 5) * 2.35 + 0.17 * Math.sin(7.4 * i + side);
    const row = i % 4 ? 0 : 1, r = radius + (row ? 0.015 : 0.013);
    at.set(Math.sin(a) * r, y + row * 0.02 + 0.006 * Math.cos(i * 5.2), Math.cos(a) * r);
    size.set(i % 5 ? 0.004 : 0.012, 0.002 + 0.001 * (i % 3), 0.002);
    marks.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(axis, a), size));
  }
  marks.name = 'floured cuff';
  marks.instanceMatrix.needsUpdate = true;
  marks.visible = false;
  (side > 0 ? j.shoulderL : j.shoulderR).add(marks);
  return marks;
}

export class Flour {
  private readonly sieve: Node;
  private readonly grains: Sprinkle;
  private readonly point = new Vec3();
  private readonly aim = new Vec3();
  private readonly wrist = new Vec3();
  private readonly pinch: Node;
  private readonly crock: Node;
  private readonly cuffs: InstancedMesh[];
  private loaded = false;
  private taken = 0;
  private level = 0;
  private amount = 0;
  occupied = false;

  constructor(private readonly dough: Node, mats: CastleMats, body: Body) {
    const table = dough.parent!;
    this.sieve = table.getObjectByName('sieved flour')!;
    this.crock = table.getObjectByName('reserve crock')!;
    this.pinch = add(body.hands.L.vis, shapes.sphere(0.008, 8, 5), mats.page, grip.x, grip.y, grip.z);
    this.pinch.name = 'pinched flour';
    this.pinch.visible = false;
    this.cuffs = [cuff(body, mats, 1), cuff(body, mats, -1)];
    this.grains = new Sprinkle(table, mats, 'flour dust', 72);
  }

  supply(meal: Meal, dt: number): void {
    const blend = this.level ? 1 - Math.exp(-2 * dt) : 1;
    this.level += (meal.flour / SENT.sack - this.level) * blend;
    // Lower both flour and scoop in the crock when a torn sack needs topping up.
    const [flour, scoop] = this.crock.children;
    flour.scale.y += (0.32 * meal.crock - flour.scale.y) * blend;
    scoop.position.y = 0.084 * flour.scale.y;
    this.taken = damp(this.taken, 0, 0.15, dt);
    this.sieve.scale.y = 0.44 * this.level - this.taken * 0.075;
    for (const marks of this.cuffs) {
      marks.count = Math.round(this.amount * spots);
      marks.visible = marks.count > 0;
    }
    this.amount = Math.max(0, this.amount - dt / 72);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): void {
    this.occupied = false;
    if (action !== 'flour') {
      this.pinch.visible = this.loaded = false;
      this.grains.clear();
      return;
    }
    if (u >= 0.8) this.grains.clear();
    const { point, aim, wrist } = this;
    const take = ease(u / 0.2), across = ease((u - 0.275) / 0.18), sweep = ease((u - 0.455) / 0.28);
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    this.sieve.localToWorld(aim.set(0, 0.082, 0));
    this.dough.getWorldPosition(point);
    point.x += 0.112 - 0.211 * sweep;
    point.y += 0.32 + 0.012 * Math.sin(TAU * sweep * 4);
    point.z -= 0.028 * Math.sin(TAU * sweep);
    aim.lerp(point, across).y += 0.095 * Math.sin(Math.PI * across);
    wrist.set(-grip.x, -grip.z, grip.y).multiplyScalar(scale).add(aim);
    body.root.worldToLocal(wrist);
    wrist.lerp(doing.left!, 1 - take).y += 0.076 * Math.sin(Math.PI * take);
    doing.left = wrist;
    doing.turn = take * (0.24 - 0.44 * across);
    doing.lean = 0.26 + 0.24 * take * (1 - across);
    doing.look = aim;
  }

  scatter(body: Body, routine: Routine): void {
    const { u } = routine;
    const hand = body.hands.L;
    const rub = u > 0.45 ? 0.21 * Math.sin(TAU * (u - 0.45) * 7) ** 2 : 0;
    fingertips(hand, forward, ease((u - 0.14) / 0.08) * ease((open - u) / 0.08) * (1 - rub));
    if (!this.loaded && u > 0.19 && u < 0.28) {
      this.sieve.localToWorld(this.point.set(0, 0.082, 0));
      this.loaded = hand.vis.localToWorld(this.wrist.copy(grip)).distanceTo(this.point) < 0.013;
    }
    if (!this.loaded) return;
    this.occupied = u < open;
    this.taken = ease((u - 0.21) / 0.07);
    const rubOut = ease((u - 0.46) / 0.25);
    this.pinch.visible = this.taken > 0 && rubOut < 1;
    this.pinch.scale.setScalar(this.taken * (1 - rubOut));
    this.amount = Math.max(this.amount, rubOut);
    this.grains.release(hand, routine, 0.46, 0.71, 0.8, this.surface);
  }

  private readonly surface = (point: Vec3) => {
    const { dough } = this;
    return dough.position.y + dough.scale.y * Math.sqrt(Math.max(0,
      0.17 ** 2 - ((point.x - dough.position.x) / dough.scale.x) ** 2 - ((point.z - dough.position.z) / dough.scale.z) ** 2));
  };
}
