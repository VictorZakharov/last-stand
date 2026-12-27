// Perrin copies two rows of names in the riders' register before re-inking the quill.
import { KEEP_PLACES } from '../../data/castleKeep';
import { Quat, Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, seatHeld } from '../../entities/models/hands';
import { clamp, smooth, TAU } from '../../util';
import { swell } from './bound';
import { fingertips, grip } from './fingertips';
import type { Body, Doing } from './folk';
import { restOn } from './handwork';
import type { Routine } from './routine';
import { Volume } from './volume';

const [x, z] = KEEP_PLACES.desk;
const ease = (t: number) => smooth(clamp(t, 0, 1));
const up = new Vec3(0, 1, 0);
const radius = 0.004;
const forward = new Vec3(0, 0, -1);

/** Two lines on the right leaf, lifting the point before returning to the left margin. */
export function twoLines(nib: Vec3, u: number, x: number, y: number, z: number, width: number): void {
  const back = ease((u - 0.42) / 0.16);
  const run = ease((u - 0.05) / 0.37) - back + ease((u - 0.58) / 0.37);
  const across = width * (0.22 + (0.154 / 0.3) * run);
  const down = 0.083 + 0.026 * back + 0.003 * Math.sin(TAU * 26 * u);
  const raise = Math.sin(back * Math.PI) * 0.039 + 0.029 * (1 - ease(u / 0.05) + ease((u - 0.95) / 0.05));
  nib.set(x + across, y + swell(across / width) + raise, z + down);
}

/** A flexible right leaf on a spread facing south, with the left thumb and finger following its near edge. */
export class TurningPage {
  private readonly leaf: Mesh;
  private readonly target = new Vec3();
  private previous = -1;
  private pinching = 0;

  constructor(body: Body, private readonly spine: Vec3, private readonly width: number, private readonly depth: number) {
    this.leaf = body.root.getObjectByName('turning leaf')! as Mesh;
    this.leaf.scale.setScalar(1 / body.root.scale.y);
  }

  set visible(on: boolean) { this.leaf.visible = on; }
  get occupied(): boolean { return this.leaf.visible && this.pinching > 0; }

  hands(body: Body): void {
    fingertips(body.hands.L, forward, this.pinching);
  }

  move(body: Body, u: number, left: Vec3, gaze: Vec3, doing: Doing): void {
    const { leaf } = this;
    const scale = body.root.scale.y * body.hands.L.vis.scale.x;
    // The reader faces north. Pick up the near edge of the right page and
    // carry it over the spine, releasing it only once it lies on the left.
    const hold = ease(u / 0.215) * ease((1 - u) / 0.215);
    const turn = ease((u - 0.23) / 0.54);
    this.pinching = ease((u - 0.12) / 0.095) * ease((0.88 - u) / 0.095);
    body.root.worldToLocal(leaf.position.set(this.spine.x, this.spine.y + 0.008, this.spine.z));
    leaf.rotation.z = (1 - turn) * Math.PI;
    // Flatten through vertical and reverse the curvature on the other side.
    // Both ends match the printed spread, including the hollow at the spine.
    const bend = Math.cos(leaf.rotation.z);
    if (this.previous !== turn) {
      this.previous = turn;
      const { geometry } = leaf;
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        position.setY(i, bend * (swell(position.getX(i) / this.width) - swell(0)));
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.attributes.normal.needsUpdate = true;
    }
    leaf.localToWorld(gaze.set(this.width / 2, bend * (swell(0.5) - swell(0)), -this.depth / 2));
    this.target.set(grip.x, -grip.z, -grip.y).multiplyScalar(scale).add(gaze);
    left.lerp(this.target, hold).y += 0.086 * Math.sin(Math.PI * hold);
    doing.turn = 0.08 - 0.44 * hold * (1 - turn);
    doing.lean += 0.088 * hold;
  }
}

export class Register {
  private readonly pen: Node;
  private readonly leaf: TurningPage;
  private readonly left = new Vec3();
  private readonly surface = { at: new Vec3(), normal: new Vec3() };
  private readonly gaze = new Vec3();

  private readonly volume?: Volume;
  private readonly nib = new Vec3();
  private readonly axis = new Vec3();
  private readonly elbow = new Vec3();
  private readonly carry = new Vec3(-0.31, 1.095, 0.225);
  private atDesk = false;
  private returning = false;
  private readonly wrist = new Vec3();
  private readonly offset = new Vec3();
  private readonly inverse = new Quat();

  get occupied(): boolean {
    return !!this.volume?.occupied || this.leaf.occupied;
  }

  constructor(body: Body, room: Node) {
    const book = room.getObjectByName('riders volume');
    if (book) this.volume = new Volume(book as Mesh);
    this.pen = body.root.getObjectByName('writing quill')!;
    this.leaf = new TurningPage(body, new Vec3(x, 0.893, z + 0.2), 0.3, 0.42);
  }

  reach(body: Body, { action, u }: Routine, doing: Doing): boolean {
    const { nib, axis, wrist, offset, elbow } = this;
    this.leaf.visible = action === 'turnPage';
    this.atDesk = action === 'write' || action === 'dip' || action === 'read' || action === 'trace'
      || action === 'smooth' || action === 'turnPage';
    if (!this.atDesk) {
      this.returning = true;
      if (action === 'measure' || action === 'shelve') this.volume?.reach(body, action === 'measure' ? u : 1 + u, doing);
      // Hold it away from his coat. Roll the point up to the light, then lower it before walking on.
      const inspect = action === 'inspect' ? ease(u / 0.38) * ease((1 - u) / 0.38) : 0;
      // Turn across his chest, keeping the plume outboard and the nib in front of his eyes.
      axis.set(0.25 + 0.69 * Math.sin(inspect * 1.92), -0.87 + 1.95 * inspect,
        0.5 - 0.58 * inspect).transformDirection(body.root.matrixWorld);
      elbow.set(-0.3, 0.22, -1).transformDirection(body.root.matrixWorld);
      doing.right = wrist.copy(this.carry);
      if (inspect) {
        wrist.x += (0.092 + 0.042 * Math.sin(TAU * u)) * inspect;
        wrist.y += 0.282 * inspect;
        wrist.z += 0.165 * inspect;
        doing.look = body.root.localToWorld(nib.copy(wrist)).addScaledVector(axis, 0.16);
      }
      return true;
    }
    elbow.set(0.3, 0.22, 1);
    doing.lean = 0.405;
    doing.turn = 0.08;
    doing.look = nib;
    if (action === 'write') {
      twoLines(nib, u, x, 0.893, z + 0.2, 0.3);
      axis.set(-0.35, -1, -0.39).normalize();
    } else if (action === 'dip') {
      // Cross the bronze lip above it, then lower the nib vertically into the ink.
      const cross = ease(u / 0.31), dip = ease((u - 0.33) / 0.13) * ease((0.71 - u) / 0.14);
      const away = ease((u - 0.74) / 0.26);
      nib.set(x + 0.22 + 0.15 * cross - 0.103 * away,
        0.945 + 0.106 * ease(u / 0.21) - 0.089 * dip + 0.038 * away,
        z + 0.309 - 0.019 * cross + 0.154 * away);
      axis.set(-0.35 + 0.28 * cross, -1, -0.39 + 0.34 * cross).normalize();
    } else {
      // Keep the wet point off the spread while the left hand follows the text.
      const settle = action === 'read' ? ease(u / 0.34) : 1;
      const clear = action === 'turnPage' ? Math.sin(Math.PI * u) : 0;
      nib.set(x + 0.267 + 0.079 * settle + 0.056 * clear, 1.089 - 0.091 * settle + 0.045 * clear,
        z + 0.444 + 0.034 * settle);
      axis.set(-0.07 - 0.18 * settle, -1, -0.05 - 0.52 * settle).normalize();
      doing.look = this.gaze;
      doing.lean = 0.29 + 0.078 * Math.sin(Math.PI * u);
    }
    this.page(body, action, u, doing);
    fistReach(body.hands.R, axis, elbow, radius, offset);
    wrist.copy(nib).addScaledVector(axis, -0.16 * body.root.scale.y).sub(offset);
    doing.right = body.root.worldToLocal(wrist);
    if (action === 'write' && this.returning) {
      const reach = ease(u / 0.082);
      wrist.lerp(this.carry, 1 - reach).y += 0.074 * Math.sin(Math.PI * reach);
      if (reach === 1) this.returning = false;
    }
    if (action === 'turnPage') wrist.lerp(this.carry, ease((u - 0.8) / 0.2));
    doing.gripped = true;
    return true;
  }

  private page(body: Body, action: Routine['action'], u: number, doing: Doing): void {
    const { left, surface } = this;
    const scale = body.root.scale.y * body.hands.L.vis.scale.x;
    const pass = Math.sin(Math.PI * u);
    const across = action === 'smooth' ? 0.077 + 0.158 * pass
      : action === 'trace' ? 0.15 + 0.094 * Math.sin(TAU * u) : 0.15;
    const depth = action === 'trace' ? 0.088 + 0.043 * pass : 0.132;
    surface.at.set(x - across, 0.893 + swell(across / 0.3), z + 0.2 + depth);
    const slope = (swell((across + 0.015) / 0.3) - swell((across - 0.015) / 0.3)) / 0.03;
    surface.normal.set(slope, 1, 0).normalize();
    left.copy(surface.at).addScaledVector(surface.normal, 0.043 * scale).z += 0.104 * scale;
    this.gaze.copy(surface.at);
    if (action === 'read') {
      this.gaze.x = x + 0.139 + 0.079 * Math.sin(TAU * 2 * u);
      this.gaze.z = z + 0.283 + 0.026 * ease((u - 0.45) / 0.1);
    }
    if (action === 'turnPage') this.leaf.move(body, u, left, this.gaze, doing);
    doing.left = body.root.worldToLocal(left);
  }

  write(body: Body, { action }: Routine): void {
    const { axis, pen, inverse, elbow } = this;
    pen.visible = true;
    body.j.handR.getWorldQuaternion(inverse).invert();
    pen.quaternion.setFromUnitVectors(up, axis).premultiply(inverse);
    hold(body.hands.R, axis, radius, elbow);
    seatHeld(body.hands.R, pen, radius);
    if (action === 'measure' || action === 'shelve') this.volume?.hand(body);
    if (!this.atDesk) return;
    if (action === 'turnPage') this.leaf.hands(body);
    else restOn(body.hands.L, forward, this.surface);
    if (action === 'trace') {
      // Follow one line with the index, lifting the other fingers off the lettering.
      const fingers = body.hands.L.f;
      for (let i = 1; i < fingers.length; i++) fingers[i].j[0].rotation.x -= 0.16;
    }
  }
}
