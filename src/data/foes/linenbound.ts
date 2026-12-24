// The Linenbound: Sunscour's bruiser.
// Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words, no figures) and any trophy its fall
// hangs in the house of records: read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { linenbound: true } }

export const FOES: FoeFile = {
  linenbound: {
    def: {
      name: 'Linenbound', model: 'linenbound', ai: 'melee',
      life: 140, damage: 24, damageType: 'physical', speed: 3.7, radius: 0.3,
      range: 1.75, windup: 0.6, recover: 0.6, cooldown: 1.3,
      cost: 1.5, score: 1.5,
    },
    note: {
      role: 'Bruiser',
      does: 'A tomb guard in old linen and gold, still at its post. It walks straight at you with its arms held out and swings once in range.',
      strengths: ['Hits hard for a common foe and takes a while to bring down.', 'Its reach is longer than it looks.'],
      weaknesses: ['Slow on its feet: a hero who keeps moving is never caught.', 'Its swing has a clear wind-up you can step out of.'],
      beat: ['Step back as its arm rises, then punish the recovery.', 'Deal with the Sandnips around it first; it will arrive later.', 'Ranged heroes: walk backwards and keep shooting.'],
      vs: {
        warrior: 'A raised shield takes its blow easily; Power Strike knocks it far back.',
      },
    },
  },
};
