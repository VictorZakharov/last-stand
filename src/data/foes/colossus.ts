// The Hollow Colossus: the Crypt's boss.
// Its stats at wave 1 (`EnemyDef`), how to fight it (the guide's words, no figures) and any trophy its fall
// hangs in the house of records: read by data/enemies.ts with every other foe's file in this folder.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { colossus: true } }

export const FOES: FoeFile = {
  colossus: {
    def: {
      name: 'The Hollow Colossus', model: 'colossus', ai: 'boss',
      life: 5200, damage: 110, damageType: 'fire', speed: 2.9, radius: 1.05,
      range: 4.2, slamRadius: 5.5, windup: 1.2, recover: 1.0, cooldown: 2.0,
      projectile: { speed: 12, radius: 0.5, color: 0xff6a2a, trail: 0x1a1210, core: 0.5, look: 'magma' },
      summon: 'imp',
      cost: 0, score: 60, knockbackResist: 1, freezeResist: 0.7, heft: 6, boss: true, accent: 0xb070ff,
    },
    note: {
      role: 'Boss of the Crypt',
      does: 'A towering lord of the crypt. Up close it slams the ground round itself, or ahead of itself to where you are heading; at range it looses fans of burning magma bolts; and every so often it roars and calls Voidlings to its side.',
      strengths: ['An enormous amount of Health, growing with the wave and the party.', 'Its slam covers a wide circle, and lands ahead of it when you skirt its edge.', 'Two volleys of bolts in quick succession: the second one aims at where you will be, however far off you run.', 'Cannot be knocked back and shakes off freezes quickly.'],
      weaknesses: ['Every slam is marked by a ring first.', 'Its volleys need a clear line: a pillar blocks them.', 'Slow, and its summons come at a steady pace you can plan around.'],
      beat: ['Fight at medium range: close enough that it does not volley often, far enough to walk out of its ring once it shows.', 'When it roars, turn on the Voidlings at once before they surround you.', 'Run across its first volley, then change your way or your pace before the second; hide behind pillars when you need a breather.', 'Save your burst (cooldowns, the draught) for after a slam lands.'],
      vs: {
        warrior: 'Iron Bellow\'s ward soaks a volley; strike in the gap after each slam.',
        mage: 'Void Lance through it and its summons in one line.',
        ranger: 'Your shots reach further than its volleys: back away as it comes, and raise a Strawman for the Voidlings it calls.',
      },
    },
    // (the Hollow Colossus's head, mounted: its cracked stone, horns and crystal crown, a violet glow left in its eyes;
    // world/trophies/colossus.ts)
    trophy: { name: "The Hollow Colossus's Head", plaque: 'Colossus', kind: 'wall', place: 'wall-inner-left', colour: 0x44444e, trim: 0xb070ff },
  },
};
