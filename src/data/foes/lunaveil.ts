// The Thornwood's dusk moth. Its wingbeats mark the hero's position, then strike there in sequence.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { lunaveil: true } }

export const ECHO = { radius: 2.6, warn: 1.08, delay: 0.63, weak: 1.6, reach: 16, colour: 0x64eadd };
export const SHEAR = { radius: 1.15, warn: 0.945, delay: 0.24, recover: 0.7, stride: 2.4, offset: 2.4, bow: 1.6, colour: 0xba99ff };
export const STARS = { radius: 1.5, warn: 1.485, recover: 0.85, orbit: 4.6, colour: 0xffba56 };
export const FLOCK = {
  gather: 0.38, flight: 0.96, every: 0.5, pulses: 4, recover: 0.46,
  radius: 2.4, hurt: 0.2, count: 12, extra: 4, colour: 0x96fb4b,
};
/** Moonfall (its clock is entities/lunaSky.ts): she gathers, climbs `height` m out of reach, her shadow hunts a hero at
 *  `pace` m/s, locks on a spot for `lock` s, then she falls on it over the last `dive` s of that and lies `stuck`. In her
 *  second phase `shards` stars come down round her crater, `orbit` m from it, as she lies there. */
export const MOONFALL = {
  gather: 0.9, climb: 1.25, hunt: 1.7, lock: 1.15, dive: 0.36, stuck: 3.2, rise: 0.75,
  height: 17, pace: 7, radius: 3.1, hurt: 1.4, edge: 2.2, shards: 6, orbit: 5.4, colour: 0xcfe4ff,
};
export const FLOCK_TIME = FLOCK.gather + FLOCK.flight + (FLOCK.pulses - 1) * FLOCK.every + FLOCK.recover;

export const FOES: FoeFile = {
  lunaveil: {
    def: {
      name: 'Lunaveil', model: 'lunaveil', ai: 'lunaveil',
      life: 4300, damage: 120, damageType: 'vitality', speed: 3.1, radius: 1.05,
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
      does: 'A great dusk moth that marks your steps, sweeps your flanks and calls down stars. She then sends poisonous butterflies to circle your position. Last she climbs out of reach and dives onto the spot her shadow marks. Below half Health she adds a third echo, a fourth pair of wing marks, two more stars and a larger flock, and stars fall round her crater.',
      strengths: [
        'Moonlit rings appear underfoot with each beat of her wings.',
        'Moonshear sweeps violet crescents down both sides of your path.',
        'Every amber star falls at once, including the one underfoot.',
        'The butterflies poison anyone inside their green circle in repeated pulses.',
        'Nothing reaches her in the sky. Her moonlit shadow follows you until it locks.',
      ],
      weaknesses: ['Each ring stays where you were when it appeared.', 'Her exposed heart takes extra damage after the last echo.', 'After her dive she lies stunned in her crater with her heart open.'],
      beat: ['Keep walking until the last echo bursts. Strike when her heart glows gold.', 'Move straight toward her between the violet crescents.', 'When the stars appear, step sideways through a gap.', 'Wait for the green circle, then leave it and stay out until the butterflies scatter.', 'Walk out from under the shaft of moonlight, then run in and strike her while she is down.'],
    },
    trophy: { name: 'The Moonwing Brooch', plaque: 'Lunaveil', kind: 'cabinet', place: 'shelf-middle-right', colour: 0x278e86, trim: 0xffc76b },
  },
};
