// What a war table challenge does to the screen (data/challenges.ts `sight`; #981's "Limited Vision", offered at the
// table, #995): the village's fog of what he can't see laid round the hero wherever he stands (core/sight.ts
// `seeWithin`), a few metres out, and black past it, the foes in it too (ui/sightVeil.ts). Each game its own hero's.
// (Darkness, the frame drawn darker, was taken out for Glass Cannon: from play, "darkness useless though")
import { G } from '../state';
import { challengeRules } from '../game/warTable';
import { seeWithin } from '../core/sight';
import './sightVeil';

/** The frame's veil as the run's challenge has it: called each frame. */
export function updateChallengeVeil(): void {
  const rules = G.mode === 'run' ? challengeRules() : null;
  seeWithin(rules?.sight ?? null);
}
