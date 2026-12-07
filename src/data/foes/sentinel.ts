// The Stone Sentinel: the Lantern Warden's lesser guardians in the stone chamber (game/trialFight.ts), standing as
// statues round the island's rim until they wake one by one, their slits kindling first, then walking stiffly at the
// hero like machines. Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words) and its numbers
// (`SENTINEL`): read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { sentinel: true } }

/** The Sentinel's numbers: how long it takes to wake (s), and its lurching walk's beat (steps a second) and how fast
 *  between steps against its whole speed. */
export const SENTINEL = { wake: 1.8, beat: 1.6, least: 0.15 } as const;

export const FOES: FoeFile = {
  sentinel: {
    def: {
      name: 'Stone Sentinel', model: 'sentinel', ai: 'sentinel',
      life: 380, damage: 24, damageType: 'physical', speed: 2.6, radius: 0.62,
      range: 1.9, slamRadius: 2.3, windup: 0.85, recover: 0.75, cooldown: 1.7,
      cost: 0, score: 0, knockbackResist: 0.6, freezeResist: 0.3, heft: 3, accent: 0x5fe8ff,
    },
    note: {
      role: 'Guardian of the Stone Chamber',
      does: 'A lesser guardian of carved slate, standing like a statue at the edge of the Stone Chamber until the trial wakes it. Its face slit kindles first, then it walks at you in stiff, jerky steps and brings both fists down on the floor.',
      strengths: ['Hard stone: it takes a while to break.', 'Its slam strikes all round where it lands.'],
      weaknesses: ['They wake one at a time: a glowing slit tells you which is next.', 'Slow and stiff: easy to walk away from.', 'Every slam is marked by a ring first.'],
      beat: ['Break each one as it wakes, before the next joins it.', 'Step out of the ring, then strike while its fists are on the floor.'],
      vs: {
        warrior: 'Strike it as its fists land; its stiff steps can\'t follow a charge.',
        mage: 'Freeze it as it walks and keep your distance.',
        ranger: 'Back away as you shoot: it never catches a hero who keeps moving.',
      },
    },
  },
};
