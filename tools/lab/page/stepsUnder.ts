// The step under each blow of a chain, seen from outside him: how far either foot went over the ground round the moment
// it lands. A fighter who keeps cutting from one stance strikes with his arms alone.
import type { Player } from '../../../src/entities/player';
import { Vec3 } from '../../../src/engine/api';

/** how long before and after a blow its step is looked for (60ths of a second), and the least that is one (m) */
const BEFORE = 30, AFTER = 5, STEP = 0.12;

interface Feet { t: number; at: [Vec3, Vec3]; ahead: [number, number] }

/** The steps his feet take under a strike. */
export class StepsUnder {
  private readonly frames: Feet[] = [];
  private readonly blows: number[] = [];
  private wasFired = false;

  constructor(private readonly hero: Player) {}

  read(t: number): void {
    const { model, casting, pos, facing } = this.hero;
    const joints = model.joints;
    if (!joints) return;
    joints.root.updateMatrixWorld(true);
    const at: [Vec3, Vec3] = [new Vec3(), new Vec3()];
    [joints.ankleL, joints.ankleR].forEach((ankle, side) => at[side].setFromMatrixPosition(ankle.matrixWorld));
    const ahead = at.map(({ x, z }) => (x - pos.x) * Math.sin(facing)
      + (z - pos.z) * Math.cos(facing)) as [number, number];
    this.frames.push({ t, at, ahead });
    // (the blow is the cut's own, as it lands: a foe beside the first is struck some frames sooner, his foot still
    // going)
    const fired = !!casting?.fired && casting.t >= casting.fireAt;
    if (fired && !this.wasFired) this.blows.push(t);
    this.wasFired = fired;
  }

  /** How far each foot went over the ground round the blow at `blow` (m). */
  private stepped(blow: number): [number, number] {
    const round = this.frames.filter(({ t }) => t >= blow - BEFORE && t <= blow + AFTER);
    return [0, 1].map((side) => {
      const from = round[0].at[side];
      return Math.max(...round.map(({ at }) => Math.hypot(at[side].x - from.x, at[side].z - from.z)));
    }) as [number, number];
  }

  report(): string {
    const said = this.blows.map((blow) => this.stepped(blow).map((far) => (far * 100).toFixed(0)).join('/'));
    return `Steps under each blow, left/right foot (cm): ${said.join(', ')}`;
  }

  problems(): string[] {
    // (a blow the film ends on has no step to read: his foot was still in the air)
    const last = this.frames.at(-1)?.t ?? 0;
    return this.blows.filter((blow) => blow + AFTER <= last)
      .filter((blow) => Math.max(...this.stepped(blow)) < STEP)
      .map((blow) => `no step under the blow at ${blow}: his feet stood where they were`);
  }

  /** Where each ankle is ahead of him and off the ground, frame by frame (cm). */
  trace(): string {
    const cm = (metres: number) => (metres * 100).toFixed(0);
    return this.frames.map(({ t, at, ahead }) => `feet ${t}: left ${cm(ahead[0])} up ${cm(at[0].y)}, ` +
      `right ${cm(ahead[1])} up ${cm(at[1].y)}`).join('\n');
  }
}
