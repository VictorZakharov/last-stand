// The Stone Sentinel: the Deepstone Guardian's lesser guardians in the stone chamber (game/trialFight.ts), kneeling asleep
// at their shrines round the island's rim until they wake one by one, their slits kindling first, the stone shuddering
// as they rise, then walking heavily at the hero. Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words) and its numbers
// (`SENTINEL`): read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { sentinel: true } }

/**
 * The Sentinel's numbers: how long it takes to wake and rise off its knee (s), and its two attacks besides its slam
 * (round 18, Kenneth: the guardians "a ranged throw and a sweeping slash", telegraphed and dodgeable):
 * - `slash`: up close, every other blow, its right gauntlet swept through an arc before it, warned by the arc burning
 *   onto the floor: how far it reaches from its middle (m), how wide either side of its facing (rad: the Guardian's
 *   swipe's, whose blade it draws), its warning and its recover (s), and the share of its damage;
 * - `hurl`: a stone torn from the floor and thrown at where the hero stands as it leaves its hand, its landing ringed
 *   on the floor while it flies, from `from` to `reach` m off, at most every `every` s: its windup and recover
 *   (s), its time in the air at its nearest and a metre further (s), the burst's radius (m) and its share of damage.
 *   At 12 m it's in the air about 1.1 s: a hero who keeps moving is never where it lands.
 */
export const SENTINEL = {
  wake: 2.6,
  slash: { reach: 3.4, arc: 1.0, warn: 0.9, recover: 0.6, hurt: 0.8 },
  hurl: { from: 6.5, reach: 18, every: 5, windup: 1.0, recover: 0.7, flight: [0.68, 0.035], radius: 1.8, hurt: 0.7 },
} as const;

export const FOES: FoeFile = {
  sentinel: {
    def: {
      name: 'Stone Sentinel', model: 'sentinel', ai: 'sentinel',
      life: 380, damage: 24, damageType: 'physical', speed: 2.1, radius: 0.7,
      range: 2.1, slamRadius: 2.5, windup: 0.85, recover: 0.75, cooldown: 1.7,
      cost: 0, score: 0, knockbackResist: 0.6, freezeResist: 0.3, heft: 3, accent: 0x5fe8ff, ownsBody: true,
    },
    note: {
      role: 'Guardian of the Stone Chamber',
      does: 'A lesser guardian of carved slate, kneeling asleep at its shrine at the edge of the Stone Chamber until the trial wakes it. Its face slit kindles first, the stone shudders, and it rises off its knee, then walks at you with heavy steps. Up close it brings both fists down on the floor, or sweeps its gauntlet through a wide arc; further off it tears a stone from the floor and throws it at where you stand.',
      strengths: ['Hard stone: it takes a while to break.', 'Its slam strikes all round where it lands, and its sweep covers a wide arc before it.', 'Its thrown stone reaches you across the island.'],
      weaknesses: ['They wake one at a time: a glowing slit tells you which is next.', 'Slow and heavy: easy to walk away from.', 'Every slam is marked by a ring first, every sweep by an arc burning onto the floor.', 'Its stone lands where you stood as it threw: keep moving and it misses.'],
      beat: ['Break each one as it wakes, before the next joins it.', 'Step out of the ring, or behind its arc, then strike while it recovers.', 'Far off, step aside of the ring under its stone.'],
      vs: {
        warrior: 'Strike it as its fists land; its heavy steps can\'t follow a charge.',
        mage: 'Freeze it as it walks and keep your distance.',
        ranger: 'Back away as you shoot: it never catches a hero who keeps moving.',
      },
    },
  },
};
