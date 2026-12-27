// The Thornwood's dusk moth. Its wingbeats mark the hero's position, then strike there in sequence.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { lunaveil: true } }

export const ECHO = { radius: 2.6, warn: 1.2, delay: 0.63, weak: 1.6, reach: 16, colour: 0x64eadd };
export const SHEAR = { radius: 1.15, warn: 1.05, delay: 0.24, recover: 0.7, stride: 2.4, offset: 2.6, bow: 1.6, colour: 0xba99ff };
export const STARS = { radius: 1.5, warn: 1.65, recover: 0.85, orbit: 4.6, colour: 0xffba56 };

export const FOES: FoeFile = {
  lunaveil: {
    def: {
      name: 'Lunaveil', model: 'lunaveil', ai: 'lunaveil',
      life: 4300, damage: 108, damageType: 'vitality', speed: 3.1, radius: 1.05,
      range: 3.6, windup: ECHO.warn, recover: ECHO.weak, cooldown: 0.8,
      cost: 0, score: 90, knockbackResist: 1, freezeResist: 0.6, heft: 5, boss: true, accent: ECHO.colour,
      bossKit: {
        phases: [{ below: 1 }, { below: 0.5, banner: 'The wings unfold · A third echo' }],
        attacks: {},
        weak: { taken: 1.5, edge: 0xffc764 },
      },
    },
    note: {
      role: 'Boss of the Thornwood',
      does: 'A great dusk moth that beats a trail of echoes into the ground, sweeps both wings along your flanks, then calls down the stars. Below half Health she adds a third echo, a fourth pair of wing marks and two more stars.',
      strengths: [
        'Moonlit rings appear underfoot with each beat of her wings.',
        'Moonshear sweeps violet crescents down both sides of your path.',
        'Every amber star falls at once, including the one underfoot.',
      ],
      weaknesses: ['Each ring stays where you were when it appeared.', 'Her exposed heart takes extra damage after the last echo.'],
      beat: ['Keep walking until the last echo bursts. Strike when her heart glows gold.', 'Move straight toward her between the violet crescents.', 'When the stars appear, step sideways through a gap.'],
    },
    trophy: { name: 'The Moonwing Brooch', plaque: 'Lunaveil', kind: 'cabinet', place: 'shelf-middle-right', colour: 0x278e86, trim: 0xffc76b },
  },
};
