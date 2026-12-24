// The Dunestinger: Sunscour's heavy.
// Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words, no figures) and any trophy its fall
// hangs in the house of records: read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { dunestinger: true } }

export const FOES: FoeFile = {
  dunestinger: {
    def: {
      name: 'Dunestinger', model: 'dunestinger', ai: 'slam',
      life: 620, damage: 80, damageType: 'vitality', speed: 3.0, radius: 0.8,
      range: 3.0, slamRadius: 3.4, windup: 1.05, recover: 0.8, cooldown: 2.6,
      throws: {
        what: 'lava', venom: true, from: 7, reach: 16, windup: 0.85, recover: 0.6, cooldown: 3.2,
        flight: [0.85, 0.035], splash: [1.8, 0.75], pool: [1.5, 2.5, 0.3],
      },
      cost: 5, score: 6, knockbackResist: 0.7, heft: 2.5, sparesItsKind: true,
    },
    note: {
      role: 'Heavy',
      does: 'A scorpion the size of a cart, up on two legs. It brings both pincers down on the ground in front of it, and flicks gobs of venom from its tail at a hero who keeps away.',
      strengths: ['A slam that can take a large share of your Health at once, over a wide area.', 'Lots of Health, and hard to knock back.', 'Punishes standing still at range with venom, which leaves a pool behind.'],
      weaknesses: ['Its slam is marked by a red ring on the ground long before it lands.', 'Slow to turn and to walk.', 'Where the venom will land is marked too: keep moving and it misses.', 'Its slam and its venom hurt the other foes caught in them, though never another Dunestinger: lead it into a pack.'],
      beat: ['Watch for the red ring and step out of it, then hit it while it recovers.', 'When its tail draws back, move; and never stand in a pool of venom.', 'Daze, freeze or lure it to stop the slam before it lands.'],
      vs: {
        warrior: 'Do not try to block the slam with a lowered shield; raise it or step out.',
        mage: 'Glacial Nova stops its slam cold; Starfall\'s chill slows it further.',
        ranger: 'Lancewood Shot through it and whatever stands behind it.',
      },
    },
  },
};
