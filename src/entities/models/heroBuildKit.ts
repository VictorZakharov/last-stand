// Inputs shared by the foreground rig and its cold, offstage build.
import type { RigParts } from '../../engine/pkg/runtime/rigParts.ts';
import type { Gear } from '../../types';
import type { PackedHeads } from './head';
import type { fittedFists, handInputs } from './hands';
import type { fittedWraps } from './shapes';
import type { ApartState } from './poseApartKit';

export interface HeroRecipe {
  model: string;
  classId: string;
  detail: number;
  head: string;
  shapes: PackedHeads;
  hands: ReturnType<typeof handInputs>;
}

export interface HeroPieces {
  parts: RigParts;
  fists: ReturnType<typeof fittedFists>;
  wraps: ReturnType<typeof fittedWraps>;
}

export interface HeroSetup {
  gear: Gear;
  names: string[];
  relief: unknown;
  drapeRounds: number;
  reducedMotion: boolean;
}

export interface RestFrame {
  reset: boolean;
  state: ApartState;
}
