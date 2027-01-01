// What the page and the pose worker (`pose.worker.ts`) say to each other: a partner's mirror built, posed and
// dropped, and his pose sent back. Plain data alone: the AnimState's hooks (`look`, `over`) stay on the page, the
// look-at's target sent in their place.
import type { AnimState, Gear } from '../../types';
import type { StepGoal } from '../movement';
import type { ChairSent } from '../chair';
import type { BodyStood } from './person/dressed';
import type { PackedPose } from './poseMirror';

/** A pose's inputs as plain numbers: his AnimState without its hooks, his place and his root's, the look's target. */
export interface ApartState {
  anim: Omit<AnimState, 'look' | 'over' | 'puts'>;
  /** where the page's copy of him stands (`Player.obj.position`) */
  at: [number, number, number];
  /** his root's place, turn (and its order) and size under it */
  place: [number, number, number];
  turn: [number, number, number];
  order: 'XYZ' | 'YXZ';
  size: number;
  /** whether he's drawn coarse (`setDrapeAfar`) */
  far: boolean;
  /** whether the legs set off from standing (`LegIK.setOff`) on the phase given */
  setOff: boolean;
  /** whether the page posed him since the state before: his mirror's legs take him up from here (`LegIK.resume`) */
  resumes?: boolean;
  /** the look-at's target, as `Player.lookAtFoe` finds it (null: no look-at) */
  look: { from: [number, number, number]; facing: number; at: [number, number, number] | null; idle: boolean;
    dt: number; reset: boolean } | null;
  /** the chess chair his hands are on, over his pose (none: his own class's arms) */
  chair?: ChairSent;
  /** A walking partner's steering after contact with walls and props. */
  goal?: StepGoal;
  /** how long his arms have eased out of the pose he was in (s, `AnimState.puts`), over his class's; none: they don't */
  eases?: number;
  /** the lab's canary: the number of the pose sent back at this place moved by 0.01 */
  plant?: number;
}

/** A message to the pose worker, about mirror `id`. */
export interface ApartAsk {
  id: number;
  frame: number;
  /** his mirror built: the hero's model id, class, the detail he was built at, his gear */
  build?: { model: string; classId: string; detail: number; gear: Gear | null };
  /** his gear changed (`Model.setGear`) */
  gear?: Gear;
  /** the floor's relief now (sent as it changes; null: none) */
  relief?: unknown;
  /** what every pose reads of the page's settings */
  settings?: { drapeRounds: number; reducedMotion: boolean };
  /** his grown body, once it's on him or he's in another: stood with his pose from then on (null: none) */
  body?: BodyStood | null;
  state?: ApartState;
  /** his mirror let go */
  drop?: boolean;
}

/** A pose sent back for mirror `id`, with his legs as it left them and the worker's time on it (ms). */
export interface ApartReply {
  id: number;
  frame: number;
  pose: PackedPose;
  legs: { cadence: number; phaseOff: number };
  /** how his grown body's bones stand with it, and which body that is, counted as they were sent */
  body?: { stood: Float32Array; at: number };
  took: number;
  /** what the worker's build of his mirror took, sent with its first pose after it (ms), and of that the engine's
   *  module's load the first build waited for, and when it began (ms since the epoch: a worker's clock isn't the
   *  page's) */
  built?: { ms: number; engineMs: number; model: string; at: number };
  /** the mirror's nodes by name, sent with its first pose after it was built or its gear changed (the check says
   *  which differ where the twin's count isn't the mirror's) */
  names?: string[];
}
