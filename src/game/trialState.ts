// Whether the Trial of the Stone Chamber is being fought (game/trialFight.ts runs it): a module of its own, importing
// nothing, so what the fight lifts (the village's no-weapons rule in the chamber, the room's foes hidden and passed
// through) asks it without pulling the fight's code, or a cycle, into the village's, the rooms' or the foes' modules.
import type { Enemy } from '../entities/enemy';

/** the fight under way: the hero armed in the chamber, its foes shown and met there */
export const TRIAL = { on: false, intro: false };

/** Whether `e` is one of the trial's foes (`Enemy.brain.trial`, set as the fight spawns it): it stands in the
 *  chamber, so it's shown there and kept in its walls, where the lobby's foes are hidden and let be. */
export const trialFoe = (e: Enemy): boolean => e.brain.trial === 1;
