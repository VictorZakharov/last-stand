// Power Strike: a strike of Rending Cleave held until it has gathered all his strength (from the owner: "power strike
// should not be a skill on a number... it should be embedded in the LMB... a charged strike becomes power strike (from
// any direction)"). Its cost and full damage are the skill's own (`powerStrike`, data/classes/warrior.ts), so its
// place on the bar and its card say them; these are what each way of striking makes of it. First takes, tuned in play.
// How long it takes to gather is `BRACE.peak`.
import type { Strike } from '../combat/heldStrikes';

export const POWER_STRIKE = 'powerStrike';

export const POWER = {
  /** each foe's share of the skill's damage: a cut across takes in many, so each takes less */
  share: { overhead: 1, right: 0.65, left: 0.65, poke: 0.88, under: 0.8 } satisfies Record<Strike, number>,
  each: {
    /** a stab in the back with it: three times as much, as any other's, would end a brute at a blow */
    back: 1.5,
    /** how far round a cut across reaches in all, half to either side of him (rad) */
    across: Math.PI,
    /** an upswing throws the small foes it meets into the air, and those this near to them (m) */
    throws: 1.2,
  },
  /** an overhead breaks the ground: whoever stands within this of where it lands (m) takes this share of its blow, and
   *  those thrown up beside the one an upswing met; it's seen to break this long after the blow bites (s), as the head
   *  comes down past what it met */
  quake: { round: 2.7, share: 0.45, after: 0.08 },
  /** a thrust runs on past the point: how far from him, how far to either side of its line (m). How it looks: `fx/thrustLane.ts`,
   *  and every strike as it's held: `fx/strikeGround.ts` */
  lane: { far: 6.5, half: 0.55 },
};
