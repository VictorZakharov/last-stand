// The Stone Sentinel: the Lantern Warden's lesser guardians in the stone chamber (game/trialFight.ts), kneeling asleep
// at their shrines round the island's rim until they wake one by one, their slits kindling first, the stone shuddering
// as they rise, then walking heavily at the hero. Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words) and its numbers
// (`SENTINEL`): read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { sentinel: true } }

/** The Sentinel's numbers: how long it takes to wake and rise off its knee (s). */
export const SENTINEL = { wake: 2.6 } as const;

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
      does: 'A lesser guardian of carved slate, kneeling asleep at its shrine at the edge of the Stone Chamber until the trial wakes it. Its face slit kindles first, the stone shudders, and it rises off its knee, then walks at you with heavy steps and brings both fists down on the floor.',
      strengths: ['Hard stone: it takes a while to break.', 'Its slam strikes all round where it lands.'],
      weaknesses: ['They wake one at a time: a glowing slit tells you which is next.', 'Slow and heavy: easy to walk away from.', 'Every slam is marked by a ring first.'],
      beat: ['Break each one as it wakes, before the next joins it.', 'Step out of the ring, then strike while its fists are on the floor.'],
      vs: {
        warrior: 'Strike it as its fists land; its heavy steps can\'t follow a charge.',
        mage: 'Freeze it as it walks and keep your distance.',
        ranger: 'Back away as you shoot: it never catches a hero who keeps moving.',
      },
    },
  },
};
