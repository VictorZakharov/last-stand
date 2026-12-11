// What a war table challenge does to the screen (data/challenges.ts `dark` and `sight`; #981's "Darkness" and "Limited
// Vision", offered at the table, #995): under Darkness the frame drawn darker, the grade's exposure brought down as
// photo mode's look brings it (core/photoLook.ts), the rest of the look the game's; under Limited Vision the village's
// fog of what he can't see laid round the hero wherever he stands (core/sight.ts `seeWithin`), a few metres out, past
// which the field and its foes are dim and grey. Each game its own hero's. Photo mode open keeps its own look.
import { G } from '../state';
import { challengeRules } from '../game/warTable';
import { applyPhotoLook, NEUTRAL_LOOK } from '../core/photoLook';
import { seeWithin } from '../core/sight';
import { photoOn } from './photo';

/** the exposure the frame is drawn at, darkened (1 where it isn't) */
let shownAt = 1;

/** The frame's veil as the run's challenge has it: called each frame. */
export function updateChallengeVeil(): void {
  const rules = G.mode === 'run' ? challengeRules() : null;
  seeWithin(rules?.sight ?? null);
  if (photoOn()) { shownAt = 1; return; }
  const exposure = 1 - (rules?.dark ?? 0);
  if (exposure === shownAt) return;
  shownAt = exposure;
  applyPhotoLook({ ...NEUTRAL_LOOK, exposure }, exposure < 1);
}
