// The Sandnip: Sunscour's swarmer.
// Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words, no figures) and any trophy its fall
// hangs in the house of records: read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { sandnip: true } }

export const FOES: FoeFile = {
  sandnip: {
    def: {
      name: 'Sandnip', model: 'sandnip', ai: 'melee',
      life: 70, damage: 14, damageType: 'physical', speed: 6.2, radius: 0.3,
      range: 1.3, windup: 0.45, recover: 0.5, cooldown: 0.9,
      cost: 1, score: 1, gait: 3.2,
    },
    note: {
      role: 'Swarmer',
      does: 'A scarab up on its hind legs, bright as a jewel and quick to bite. They come over the sand in numbers and nip at whoever is closest.',
      strengths: ['About as quick as a hero on foot: walking away rarely shakes them.', 'They spread round you rather than queueing in a line.'],
      weaknesses: ['Very little Health: any area skill clears a pack.', 'Light: knocked back and thrown by every blow.'],
      beat: ['Let them come to you and answer with an area skill rather than chasing single ones.', 'Keep a column or a boulder at your back so they cannot close the circle.', 'Clear them before you turn to a Dunestinger: they pin you where its blows land.'],
      vs: {
        warrior: 'Rending Cleave hits the whole pack and refills your Energy for every one it touches.',
        mage: 'A Cinderburst into the middle of the pack, or Glacial Nova when they reach you.',
        ranger: 'Briarflight\'s fan at close range, or Strawman to bunch them up for a Hailfletch.',
      },
    },
  },
};
