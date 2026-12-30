// The Thornwood's dusk moth. Every attack is something her wings or her flight do: she beats up a gust, swoops low
// along a lane, shakes poisonous dust off her wings, and climbs out of sight to dive.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { lunaveil: true } }

/** Wing Gust: each beat of her wings throws a wall of air out over a fan before her, `half` rad either side of her aim
 *  and `reach` m long, `warn` s after it's marked and at `speed` m/s. It throws a hero it meets back (`shove` m/s). */
export const GUST = {
  warn: 0.95, every: 1.2, beats: 2, more: 1, speed: 13, reach: 12, half: 0.46, hurt: 0.8, shove: 13, weak: 1.6, colour: 0x8fe9e0,
};
/** Swoop: she flies the marked lane end to end in `fly` s, `wide` m to either side of its middle and `nose` m
 *  before her, `past` m beyond the hero, and in her second phase turns and comes back (`turn` s between). */
export const SWOOP = {
  warn: 0.95, fly: 0.85, turn: 0.3, recover: 0.7, runs: 1, more: 1, wide: 1.4, nose: 0.95, past: 4.5, least: 8, most: 15, hurt: 1,
  colour: 0xc9b4ff,
};
/** Poison Dust: she shakes it off her wings (`gather`), fans it over to where the hero stood (`flight`) and keeps it
 *  there for `pulses` ticks `every` s apart. */
export const DUST = {
  gather: 0.55, flight: 1.05, every: 0.5, pulses: 4, recover: 0.5, radius: 2.6, wider: 0.7, hurt: 0.2, colour: 0xb6e04a,
};
/** Moonfall (its clock is entities/lunaSky.ts): she gathers, climbs `height` m out of reach, her shadow hunts a hero at
 *  `pace` m/s, locks on a spot for `lock` s, then she falls on it over the last `dive` s of that and lies `stuck`. */
export const MOONFALL = {
  gather: 0.9, climb: 1.25, hunt: 1.7, lock: 1.15, dive: 0.36, stuck: 3.2, rise: 0.75,
  height: 17, pace: 7, radius: 3.1, hurt: 1.4, past: 1.4, colour: 0xcfe4ff,
};
/** how far off a hero may be for her to start on him (m) */
export const REACH = 14;

export const FOES: FoeFile = {
  lunaveil: {
    def: {
      name: 'Lunaveil', model: 'lunaveil', ai: 'lunaveil',
      life: 4300, damage: 120, damageType: 'vitality', speed: 3.1, radius: 1.05,
      range: 3.6, windup: GUST.warn, recover: GUST.weak, cooldown: 0.8,
      cost: 0, score: 90, knockbackResist: 1, freezeResist: 0.6, heft: 5, boss: true, accent: GUST.colour,
      bossKit: {
        phases: [{ below: 1 }, { below: 0.5, banner: 'The wings unfold · Her winds rise' }],
        attacks: {},
        weak: { taken: 1.5, edge: 0xffc764 },
      },
    },
    note: {
      role: 'Boss of the Thornwood',
      does: 'A great dusk moth who fights with her wings. She beats gusts of wind at you, swoops low through where you stand, and shakes poisonous dust off her wings onto your spot. Last she climbs out of reach and dives onto the spot her shadow marks. Below half Health she beats a third gust, swoops back a second time and sheds a wider cloud.',
      strengths: [
        'Her gusts throw you back as well as hurt.',
        'She crosses half the arena in one swoop.',
        'Her dust poisons anyone standing in it, again and again.',
        'Nothing reaches her in the sky. Her moonlit shadow follows you until it locks.',
      ],
      weaknesses: ['Each gust and swoop keeps to the way it was marked.', 'Trees and pillars stop her wind, and she never swoops through one.', 'She is winded after her last gust, her heart open.', 'After her dive she lies stunned in her crater with her heart open.'],
      beat: ['Her wings rear up before a gust. Step out of the fan to either side, or shelter behind a tree.', 'Strike when her heart glows gold.', 'Step sideways out of the lane before she flies it. Below half Health expect her straight back.', 'Leave the green dust and stay out until it settles.', 'Walk out from under the shaft of moonlight, then run in and strike her while she is down.'],
    },
    trophy: { name: 'The Moonwing Brooch', plaque: 'Lunaveil', kind: 'cabinet', place: 'shelf-middle-right', colour: 0x278e86, trim: 0xffc76b },
  },
};
