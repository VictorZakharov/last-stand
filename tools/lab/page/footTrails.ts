// How far a foot is left behind its hip as he goes round a chess chair to sit (`lab sit --film`): the furthest of it,
// which foot, and the film's frame it's at. Which foot he comes in on decides it: 40 cm on most ways in, 25 on others.
import { Vec3 } from './sceneApi.ts';
import type { Player } from '../../../src/entities/player';

/** he sits back from this share of his way in: his feet are ahead of his hips from there */
const SITS_BACK = 0.6;

const foot = new Vec3();
const hip = new Vec3();

/** The furthest a foot has trailed, kept as he's filmed. */
export class FootTrails {
  private furthest = 0;
  private said = '';
  /** he's at the seat: his way out of the chair isn't read */
  private sits = false;

  /** Read at the film's frame `at`. */
  observe(player: Player, at: number): void {
    const { sitting: { chairShare }, model: { joints } } = player;
    this.sits ||= chairShare > SITS_BACK;
    if (!joints || !chairShare || this.sits) return;
    const sides = [['left', joints.ankleL, joints.thighL], ['right', joints.ankleR, joints.thighR]] as const;
    for (const [side, ankle, thigh] of sides) {
      ankle.getWorldPosition(foot);
      thigh.getWorldPosition(hip);
      const trails = Math.hypot(foot.x - hip.x, foot.z - hip.z);
      if (trails <= this.furthest) continue;
      this.furthest = trails;
      const centimetres = (trails * 100).toFixed(0);
      this.said = `his ${side} foot ${centimetres} cm from its hip at most as he goes round it, picture ${at}`;
    }
  }

  /** What it came to, or nothing where he went round no chair. */
  get summary(): string {
    return this.said;
  }
}
