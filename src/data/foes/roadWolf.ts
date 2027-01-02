// A predator in the woods along Highwarden Road, outside the wave and draft pools.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { roadWolf: true } }

export const FOES: FoeFile = {
  roadWolf: {
    def: {
      name: 'Grey Wolf', model: 'roadWolf', ai: 'den',
      life: 86, damage: 15, damageType: 'physical', speed: 4.45, radius: 0.4,
      range: 1.01, windup: 0.54, recover: 0.72, cooldown: 1.62, turn: 5,
      cost: 1, score: 0, ownsBody: true, questOnly: true,
    },
    note: {
      role: 'Predator',
      does: 'Stalks the deer runs near Highwarden Road and snaps at travellers who stray too close.',
      strengths: ['Closes the gap quickly on open ground.'],
      weaknesses: ['Lowers its shoulders before it springs and takes a moment to recover.'],
      beat: ['Step across its nose as the ears flatten, then strike its exposed flank.'],
    },
  },
};
