// The Thornwood's dusk moth. Its wingbeats mark the hero's position, then strike there in sequence.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { lunaveil: true } }

export const ECHO = { radius: 2.6, warn: 1.2, delay: 0.63, weak: 1.6, every: 10, reach: 16, colour: 0x64eadd };

export const FOES: FoeFile = {
  lunaveil: {
    def: {
      name: 'Lunaveil', model: 'lunaveil', ai: 'lunaveil',
      life: 4300, damage: 108, damageType: 'vitality', speed: 3.1, radius: 1.05,
      range: 3.6, slamRadius: 4.3, windup: 1.25, recover: 0.9, cooldown: 2,
      projectile: { speed: 13, radius: 0.38, color: ECHO.colour, trail: 0x275269, core: 0.5, look: 'spore' },
      summon: 'sporecaller',
      cost: 0, score: 90, knockbackResist: 1, freezeResist: 0.6, heft: 5, boss: true, accent: ECHO.colour,
      bossKit: {
        phases: [{ below: 1 }, { below: 0.5, banner: 'The wings unfold · A third echo' }],
        attacks: {},
        weak: { taken: 1.5, edge: 0xffc764 },
      },
    },
    note: {
      role: 'Boss of the Thornwood',
      does: 'A great dusk moth that beats a trail of moonlit rings into the ground under your feet. They burst in the order they appeared. Below half Health she marks a third spot. When the last ring breaks, she folds her wings and sinks within reach.',
      strengths: [
        'Moonlit rings appear underfoot with each beat of her wings.',
        'Calls Sporecallers to cover her from a distance.',
        'Fires two fans of spores and aims the second into your path.',
        'Slams the ground at close range.',
      ],
      weaknesses: ['Each ring stays where you were when it appeared.', 'Her exposed heart takes extra damage after the last echo.'],
      beat: ['Walk across her line of fire. Keep moving until the last ring bursts.', 'Use the golden glow to time your strongest attack.', 'Pick off the Sporecallers before she can call another brood.'],
    },
    trophy: { name: 'The Moonwing Brooch', plaque: 'Lunaveil', kind: 'cabinet', place: 'shelf-middle-right', colour: 0x278e86, trim: 0xffc76b },
  },
};
