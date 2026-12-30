// Inputs shared by the foreground rig and its cold, offstage build.
import type { RigParts } from '../../engine/pkg/bulwark.js';
import type { Gear } from '../../types';
import type { HeroWho } from './person/who';
import type { fittedFists, handInputs } from './hands';
import type { fittedWraps } from './shapes';
import type { ApartState } from './poseApartKit';

export interface HeroRecipe {
  model: string;
  classId: string;
  detail: number;
  /** whose head he has: what he wears on it is shaped round it */
  head: HeroWho;
  hands: ReturnType<typeof handInputs>;
}

export interface HeroPieces {
  parts: RigParts;
  fists: ReturnType<typeof fittedFists>;
  wraps: ReturnType<typeof fittedWraps>;
}

export interface HeroSetup {
  gear: Gear;
  /** his grown body is on him, and what the game built of it taken off */
  undressed: boolean;
  names: string[];
  relief: unknown;
  drapeRounds: number;
  reducedMotion: boolean;
}

export interface RestFrame {
  reset: boolean;
  state: ApartState;
}
