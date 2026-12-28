// Draw the volume out by the head of the binding, then press the spine back into line.
import { Vec3, type Mesh } from '../../engine/api/index.ts';
import { clamp, smooth } from '../../util';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const idle = new Vec3(0.275, 0.957, 0.122);

export class Volume {
  private readonly top = new Vec3();
  private readonly wrist = new Vec3();
  private readonly forward = new Vec3();
  private readonly back = new Vec3();
  private readonly face = { at: new Vec3(), normal: new Vec3() };
  private weight = 0;

  constructor(private readonly book: Mesh) {
    book.geometry.computeBoundingBox();
    const { min, max } = book.geometry.boundingBox!;
    this.top.set(min.x, max.y, (min.z + max.z) * 0.5);
  }

  get occupied(): boolean { return this.book.position.x < -0.001; }

  reach(body: Body, u: number, doing: Doing): void {
    const { book, face, forward, top, wrist } = this;
    const scale = body.root.scale.y * body.hands.L.vis.scale.x;
    const draw = ease((u - 0.37) / 0.44);
    const roll = ease((u - 0.79) / 0.42);
    const push = ease((u - 1.26) / 0.37);
    book.position.x = -0.105 * (draw - push);
    const angle = roll * Math.PI / 2;
    face.normal.set(-Math.sin(angle), Math.cos(angle), 0);
    // Hook fingertips over the top. Keep the heel of the hand below
    // the knuckles, so the forearm can rise with the reach.
    const tilt = angle + 0.44 * (1 - roll);
    forward.set(Math.cos(tilt), Math.sin(tilt), 0);
    this.back.set(-Math.sin(tilt), Math.cos(tilt), 0);
    book.localToWorld(face.at.copy(top));
    // Slide on the inset paper, clear the corner and set the palm against the spine.
    const away = Math.sin(Math.PI * roll);
    face.at.x += 0.041 * (1 - roll) - 0.069 * away;
    face.at.y -= 0.007 + 0.106 * roll - 0.043 * away;
    // Finish the last arm swing down by the thigh before reaching over the binding.
    this.weight = ease((u - 0.045) / 0.315) * ease((2 - u) / 0.35);
    wrist.copy(face.at).addScaledVector(face.normal, (0.043 + 0.012 * (1 - roll)) * scale)
      .addScaledVector(forward, -0.181 * scale);
    wrist.z -= 0.039 * scale * (1 - roll) + 0.012 * scale * roll;
    body.root.worldToLocal(wrist).lerp(idle, 1 - this.weight);
    wrist.z -= 0.095 * Math.sin(Math.PI * this.weight);
    doing.left = wrist;
    doing.look = face.at;
    // Bring the shoulder across before the fingertips touch the top edge.
    const reach = ease(u / 0.25) * ease((2 - u) / 0.35);
    doing.lean = 0.32 * reach;
    doing.turn = -0.55 * reach;
    doing.gripped = true;
  }

  hand(body: Body): void {
    if (this.weight > 0.02) restOn(body.hands.L, this.forward, this.face, this.weight, this.back);
  }
}
