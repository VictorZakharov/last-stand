// Between shifts Perrin leaves his working quill in the desk's bronze-lipped
// inkwell. The nib rests on the bottom and the shaft leans on the near rim.
import { KEEP_PLACES } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import type { Body, Doing } from './folk';
import { Quill } from './quill';
import type { Routine } from './routine';

const [x, z] = KEEP_PLACES.desk;
/** The quill's axis on the walk, in Perrin's frame. */
export const PEN_AXIS = new Vec3(0.25, -0.87, 0.5);
const parked = new Vec3(0.16, -1, -0.49).normalize();
const bottom = new Vec3(x + 0.37, 0.939, z + 0.299);
const up = new Vec3(0, 1, 0);
const ease = (u: number) => smooth(clamp(u, 0, 1));

export class PenRest {
  private readonly quill = new Quill();
  private readonly axis = new Vec3();
  private readonly wrist = new Vec3();
  private readonly nib = new Vec3();
  private along = 0.078;
  private progress = 0;
  closing = false;

  constructor(private readonly body: Body, private readonly room: Node, private readonly pen: Node,
    private readonly carry: Vec3) {
    keepApart(pen);
  }

  get held(): boolean { return this.progress < 0.59; }
  get packed(): boolean { return this.progress === 1; }
  get carrying(): boolean { return this.progress === 0 && !this.closing; }

  /** Keep the point in front of the hand while turning to face the desk. */
  approach(doing: Doing): void {
    this.axis.copy(PEN_AXIS).transformDirection(this.body.root.matrixWorld);
    this.quill.carry(this.body, 0);
    doing.right = this.wrist.copy(this.carry);
  }

  leave(): void {
    this.progress = 1;
    this.mount();
  }

  private mount(): void {
    const { body, pen } = this;
    const parent = this.held ? body.j.handR : this.room;
    if (pen.parent === parent) return;
    parent.add(pen);
    pen.scale.setScalar(this.held ? 1 : body.root.scale.y);
    if (!this.held) {
      pen.position.copy(bottom).addScaledVector(parked, -0.16 * pen.scale.y);
      pen.quaternion.setFromUnitVectors(up, parked);
    }
  }

  reach(doing: Doing, _routine: Routine, dt: number): void {
    const { body, axis, wrist, nib } = this;
    const t = this.progress = clamp(this.progress + (this.closing ? dt : -dt) / 2.4, 0, 1);
    this.mount();
    const over = ease((t - 0.025) / 0.32);
    const lower = ease((t - 0.355) / 0.175);
    const clear = ease((t - 0.63) / 0.23);
    // Bring the point over the opening before lowering it. The shoulder
    // stays forward until the fingertips have cleared the plume.
    axis.copy(PEN_AXIS).transformDirection(body.root.matrixWorld).lerp(parked, over).normalize();
    nib.copy(bottom).y += 0.105 * (1 - lower);
    // Slide the pinch toward the plume before the nib enters the well.
    this.along = 0.078 - 0.03 * over;
    this.quill.reach(body, nib, axis, wrist, this.along);
    body.root.worldToLocal(wrist).lerp(this.carry, 1 - over);
    wrist.y += 0.074 * Math.sin(Math.PI * over);
    wrist.x -= 0.084 * clear;
    wrist.z -= 0.25 * clear;
    wrist.y += 0.073 * ease((t - 0.63) / 0.18);
    doing.gripped = true;
    doing.right = t < 0.86 ? wrist : null;
    doing.lean = 0.47 * over * (1 - clear);
    doing.turn = 0.08 * over * (1 - clear);
    if (t < 0.86) doing.look = nib;
  }

  hands(): void {
    if (this.progress >= 0.81) return;
    const grasp = 1 - ease((this.progress - 0.594) / 0.16);
    this.quill.pose(this.body, this.held ? this.pen : undefined, this.axis, grasp, this.along);
  }
}
