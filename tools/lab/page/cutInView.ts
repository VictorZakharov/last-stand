// A cut seen through his own eyes: whether the weapon that strikes is in his view round its blow, and, traced, what
// each frame was posed from (the cast's own clock, and the action handed to the model).
import type { Player } from '../../../src/entities/player';
import type { ActionState } from '../../../src/types';
import { armsLens } from './inFrame';
import { COVERS, PASSES, sleeveShare } from './sleeveShare';
import { Quat, Vec3, type Node } from '../../../src/engine/api';
import { drawnHand, wristAngles } from '../../../src/entities/models/anatomy';

/** how far either side of its blow the weapon is looked for (60ths of a second), and how near the middle of the view
 *  it's to come (at rest at either side of it, a pair whose cut was never drawn passed) */
const ROUND = 8, MIDDLE = 0.6;
/** how far up its weapon each hand's is looked for (m), and how low in the view it still counts (its foot is at -1) */
const ALONG = 0.6, LOWEST = -0.6;

interface Frame { t: number; right: boolean; left: boolean; sleeve: Sleeve | undefined; bent: number; said: string }
interface Sleeve { arm: 'right' | 'left'; share: number }
interface Blow { at: number; hand: 'right' | 'left' }

/** how far a wrist that grips a weapon may bend off its forearm in a strike (degrees): past it, a stump stands beside
 * the hand */
const BENDS = 45;

const turn = new Quat();
const place = new Vec3(), shoulderAt = new Vec3(), elbowAt = new Vec3();

/** How much of each cut is seen in the frame. */
export class CutInView {
  private readonly frames: Frame[] = [];
  private readonly blows: Blow[] = [];
  private readonly animate: Player['model']['animate'];
  private action: ActionState | null = null;
  private wasFired = false;
  /** what holds each weapon in its fist (a pair's `tip` is the hand's that strikes, so each is kept from the start) */
  private readonly grips: Record<Blow['hand'], Node | null | undefined>;

  /** Watches what `hero`'s model is handed till `stop`. */
  constructor(private readonly hero: Player) {
    const { model } = hero;
    this.grips = { right: model.tip?.parent, left: model.offTip?.parent };
    this.animate = model.animate;
    model.animate = (state) => {
      this.action = state.action;
      this.animate.call(model, state);
    };
  }

  stop(): void {
    this.hero.model.animate = this.animate;
  }

  /** Read the frame at `t` as it was drawn. */
  read(t: number): void {
    const { casting, model } = this.hero;
    model.root.updateMatrixWorld(true);
    const fired = !!casting?.fired;
    if (fired && !this.wasFired)
      this.blows.push({ at: t, hand: casting.motion?.style === 'dual' && casting.motion.side < 0 ? 'left' : 'right' });
    this.wasFired = fired;
    const right = this.placed('right'), left = this.placed('left');
    const wrist = this.wrist();
    const posed = `R ${right.said} L ${left.said} | ${this.arms()} | wrist ${wrist.said}`;
    const said = `${t}: ${this.clock()} | ${this.posed()} | ${posed}`;
    this.frames.push({ t, right: right.seen, left: left.seen, sleeve: this.sleeve(), bent: wrist.bent, said });
  }

  /** Where `hand`'s weapon is in his view (each way -1 to 1), read part of the way up it. */
  private placed(hand: Blow['hand']): { seen: boolean; said: string } {
    const grip = this.grips[hand];
    if (!grip) return { seen: false, said: 'none' };
    const ahead = grip.localToWorld(place.set(0, ALONG, 0)).applyMatrix4(armsLens().matrixWorldInverse).z < 0;
    const { x, y } = grip.localToWorld(place.set(0, ALONG, 0)).project(armsLens());
    return { seen: ahead && Math.abs(x) < MIDDLE && y < 1 && y > LOWEST,
      said: `${x.toFixed(2)},${y.toFixed(2)}${ahead ? '' : ' behind'}` };
  }

  /** An upper arm's ends as his eyes have them (right, up, ahead, in cm). */
  private ends(arm: Sleeve['arm']): Vec3[] {
    const joints = this.hero.model.joints!, eyes = armsLens().matrixWorldInverse;
    const [shoulder, elbow] = arm === 'right' ? [joints.shoulderR, joints.elbowR] : [joints.shoulderL, joints.elbowL];
    return [shoulder.getWorldPosition(shoulderAt).applyMatrix4(eyes),
      elbow.getWorldPosition(elbowAt).applyMatrix4(eyes)];
  }

  /** How his right wrist is bent off its forearm as drawn: its flexion (back is less than 0), to the thumb's side, and
   * the
   *  forearm's own turn; `bent` 0 out of a strike of the chain, or with the wrist below his view, and once
   *  a pair's blow has landed (it follows through as its quick cuts do, held to his joints' ranges by `lab range`). */
  private wrist(): { bent: number; said: string } {
    const { handR } = this.hero.model.joints!, drawn = drawnHand(handR);
    turn.copy(handR.quaternion);
    if (drawn !== handR) turn.multiply(drawn.quaternion);
    const { flexion, radial, pronation } = wristAngles(turn, false);
    const { y } = handR.getWorldPosition(place).project(armsLens());
    const { cleave } = this.action ?? {};
    const follows = !!this.hero.gear.offWeapon && (cleave?.stroke?.beat ?? 0) > 1;
    const bent = cleave?.chained && !follows && y > -1 ? Math.hypot(flexion, radial) : 0;
    return { bent, said: [flexion, radial, pronation].map((angle) => angle.toFixed(0)).join(',') };
  }

  private arms(): string {
    const cm = ({ x, y, z }: Vec3) => [x, y, -z].map((v) => (v * 100).toFixed(0)).join(',');
    return (['right', 'left'] as const).map((arm) => `${arm} arm ${this.ends(arm).map(cm).join(' to ')}`).join(' ');
  }

  /** The upper arm that hides the most of his view, by the widest its sleeve stands in it (1 the whole height). */
  private sleeve(): Sleeve | undefined {
    let worst: Sleeve | undefined;
    for (const arm of ['right', 'left'] as const) {
      const [shoulder, elbow] = this.ends(arm);
      const share = sleeveShare(shoulder, elbow, armsLens());
      if (share > (worst?.share ?? 0)) worst = { arm, share };
    }
    return worst;
  }

  private clock(): string {
    const casting = this.hero.casting;
    if (!casting) return 'no cast';
    const { t, run = 0, fireAt, dur, brace, motion } = casting;
    const held = brace ? ` held${brace.shown ? ' shown' : ''}` : '';
    return `cast ${t.toFixed(3)} run ${run.toFixed(3)} lands ${fireAt.toFixed(3)} ends ${dur.toFixed(3)} `
      + `${motion?.cut}${held}`;
  }

  private posed(): string {
    const action = this.action;
    if (!action) return 'no action';
    const flags = [action.undecided && 'undecided', action.cleave?.chained && 'chained'].filter(Boolean).join(' ');
    return `${action.name} ${action.t.toFixed(3)} hand ${action.hand} ${flags}`;
  }

  /** The frames where a sleeve stood across his eyes, the worst of each run of them. */
  sleeves(): string[] {
    const across = this.frames.filter(({ sleeve }) => sleeve && sleeve.share > COVERS);
    const begins = across.filter(({ t }) => !across.some((other) => other.t < t && other.t >= t - 2));
    const stays = begins.filter(({ t }) => across.some((other) => other.t >= t + PASSES && other.t <= t + PASSES + 1));
    return stays.map(({ t, sleeve }) => `his ${sleeve!.arm} sleeve across his eyes at ${t}`);
  }

  /** The worst bend of his wrist in a strike, if it's more than a gripping hand's. */
  wrists(): string[] {
    const worst = this.frames.reduce((most, frame) => (frame.bent > most.bent ? frame : most), this.frames[0]);
    return worst && worst.bent > BENDS
      ? [`his wrist bent ${worst.bent.toFixed(0)} degrees off his forearm at ${worst.t}`] : [];
  }

  problems(): string[] {
    return this.blows.filter(({ at, hand }) => !this.frames.some((frame) =>
      Math.abs(frame.t - at) <= ROUND && frame[hand]))
      .map(({ at, hand }) => `the blow at ${at} was never seen: its ${hand} hand's weapon didn't cross his view`);
  }

  trace(): string {
    return this.frames.map(({ said }) => said).join('\n');
  }
}
