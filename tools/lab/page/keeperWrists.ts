// What `lab tavern`, `lab keeperday` and the pose studio read of the keeper's wrists: how far each hand is bent on its
// forearm, as it's drawn, past what a wrist gives (`ROM` in anatomy.ts). His fists held every handle square across the
// palm, so with his forearm along the handle (a broom at his side, the poker at his hip, a mug on a table he bends to)
// the wrist took the whole of the angle between them, up to 90 degrees, and nothing read it (#1689).
import { Quat } from './sceneApi.ts';
import { GRIPPED_FLEXION, ROM, wristAngles } from '../../../src/entities/models/anatomy';
import type { HandGoal, Keeper, KeeperPose } from '../../../src/entities/models/keeper';

/** how far past its range a wrist may be drawn (degrees): a hand caught between two holds for a few frames */
export const WRIST_PAST_MOST = 8;
/** how far past its range a forearm may be turned over (degrees): his shoulder gives a little too */
export const WRUNG_MOST = 12;
/** and for how long either may be so, on end (frames) */
const PAST_FOR = 6;

/** how far back a hand planted flat bends with his weight on it (degrees),
 * as in a push-up: past what it bends itself */
const LEANT_ON = -85;

/** A wrist as it's drawn: its two bends (degrees; flexed towards the palm,
 * and towards the thumb) and its forearm's turn
 *  (0 the thumb up, 90 the palm down), how far the worse of the bends is past its range, and how far the turn is. */
export interface WristRead { flexion: number; radial: number; pronation: number; past: number; wrung: number }

const forearm = new Quat();
const hand = new Quat();

/** How `keeper`'s left (0) or right (1) hand is bent on its forearm now, a
 * fist's range narrower than an open hand's. */
export function wristOf(keeper: Keeper, side: number, goal: HandGoal | null): WristRead {
  const { elbowL, elbowR } = keeper.joints;
  const elbow = side ? elbowR : elbowL;
  const drawn = keeper.handBones[side].vis;
  drawn.updateWorldMatrix(true, false);
  elbow.getWorldQuaternion(forearm).invert();
  drawn.getWorldQuaternion(hand).premultiply(forearm);
  const { flexion, radial, pronation } = wristAngles(hand, side === 0);
  const gripped = !!(goal?.held || goal?.grip || goal?.on);
  const [least, forward] = gripped ? GRIPPED_FLEXION : ROM['wrist.flexion'];
  const back = goal?.flat ? LEANT_ON : least;
  const [little, thumb] = ROM['wrist.radial'];
  const past = Math.max(0, back - flexion, flexion - forward, little - radial, radial - thumb);
  const [over, under] = ROM['forearm.pronation'];
  return { flexion, radial, pronation, past, wrung: Math.max(0, over - pronation, pronation - under) };
}

/** One reading of a hand through one step of his: the worst of it, and how long it went on past what's let. */
interface Worst { past: number; at: WristRead; longest: number; run: number }

/** Both wrists through all he does, kept by hand and step: their bends, and their forearms' turns. */
export class WristsSound {
  /** by `left hand, sweep: walk` */
  readonly bent = new Map<string, Worst>();
  readonly wrung = new Map<string, Worst>();

  read(keeper: Keeper, body: KeeperPose, doing: string): void {
    for (const side of [0, 1]) {
      const now = wristOf(keeper, side, side ? body.right : body.left);
      const key = `${side ? 'right' : 'left'} hand, ${doing}`;
      this.keep(this.bent, key, now, now.past, WRIST_PAST_MOST);
      this.keep(this.wrung, key, now, now.wrung, WRUNG_MOST);
    }
  }

  private keep(steps: Map<string, Worst>, key: string, now: WristRead, past: number, most: number): void {
    const worst = steps.get(key) ?? { past: 0, at: now, longest: 0, run: 0 };
    worst.run = past > most ? worst.run + 1 : 0;
    worst.longest = Math.max(worst.longest, worst.run);
    if (past > worst.past) Object.assign(worst, { past, at: now });
    steps.set(key, worst);
  }

  /** The steps a hand is past its range in, the furthest first: a line each. */
  table(most = Infinity): string[] {
    return [...linesOf(this.bent, bendSaid), ...linesOf(this.wrung, turnSaid)].slice(0, most);
  }

  said(): string {
    const [bent] = linesOf(this.bent, bendSaid);
    const [wrung] = linesOf(this.wrung, turnSaid);
    return `his wrists: ${bent ?? 'never past their range'}; his forearms: ${wrung ?? 'never past theirs'}`;
  }

  problems(): string[] {
    const long = (steps: Map<string, Worst>) => new Map([...steps].filter(([, step]) => step.longest > PAST_FOR));
    return [
      ...linesOf(long(this.bent), bendSaid).map((line) => `his wrist folded: ${line}`),
      ...linesOf(long(this.wrung), turnSaid).map((line) => `his forearm wrung: ${line}`),
    ];
  }
}

const bendSaid = ({ at, past, longest }: Worst): string =>
  `bent ${at.flexion.toFixed(0)}° to the palm, ${at.radial.toFixed(0)}° to the thumb, `
  + `${past.toFixed(0)}° past a wrist's range (${longest} frames on end)`;

const turnSaid = ({ at, past, longest }: Worst): string =>
  `turned to ${at.pronation.toFixed(0)}° (90° is the palm down), `
  + `${past.toFixed(0)}° past a forearm's range (${longest} frames on end)`;

function linesOf(steps: Map<string, Worst>, said: (worst: Worst) => string): string[] {
  const past = [...steps].filter(([, step]) => step.past > 0).sort((a, b) => b[1].past - a[1].past);
  return past.map(([key, step]) => `${key}: ${said(step)}`);
}
