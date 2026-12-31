// The Thornwood's dusk moth. Every attack is something only a moth does: she stares you down with the eyes on her
// wings, circles you as if you were a flame, spins herself a cocoon, and climbs out of sight to dive.
import type { FoeFile } from '../enemies';

declare module '../enemies' { interface EnemyIds { lunaveil: true } }

/** Wing Eyes: the painted eyes on her wings open for `warn` s, then flash. Whoever before her (`front` rad either side
 *  of her way) and within `reach` m has her within `half` rad of the way he looks is hurt and dazed. Nothing lower
 *  than `over` m hides her eyes. */
export const EYES = {
  warn: 1.5, every: 2.1, stares: 1, more: 1, reach: 17, front: 1.45, half: 1.15, over: 1.3,
  hurt: 0.8, daze: 1.1, weak: 2, colour: 0xffc46a,
};
/** Flame Dance: she comes to a circle `radius` m round the hero (`come`), flies it (`fly`) shedding a band of dust
 *  `thick` of the radius wide with a gap `gap` rad either side of where she began, then fans it shut (`close`) down to
 *  `least` of its size. It stings whoever it touches every `every` s, and `clench` whoever is within `grip` m as it
 *  shuts. By the wall it's drawn in off the hero, by `inward` m at most: he's always inside it. In her second phase the gap wanders round at `wander` rad/s. */
export const RING = {
  come: 0.75, fly: 1.5, close: 2.4, rest: 0.9, radius: 5.2, thick: 0.26, least: 0.22, gap: 0.56, wander: 0.5, inward: 2,
  every: 0.5, hurt: 0.4, clench: 0.8, grip: 1.7, colour: 0xb6e04a,
};
/** Cocoon: at half Health she winds herself in silk (`wrap`) and changes inside for `sealed` s. Hits worth `shell` of
 *  her Health tear it open first and she falls out, her heart bare for `torn` s; else she bursts out (`radius` m,
 *  marked `stir` s ahead). */
export const COCOON = {
  wrap: 0.9, sealed: 6, stir: 1.4, shell: 0.06, torn: 4, spread: 0.8, radius: 6.5, hurt: 1.1, shove: 13, colour: 0xe9dcff,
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
      range: 3.6, windup: EYES.warn, recover: EYES.weak, cooldown: 0.8,
      cost: 0, score: 90, knockbackResist: 1, freezeResist: 0.6, heft: 5, boss: true, accent: 0x8fe9e0,
      bossKit: {
        phases: [{ below: 1 }, { below: 0.5, banner: 'She spins her cocoon · Tear it open' }],
        attacks: {},
        weak: { taken: 1.5, edge: 0xffc764 },
      },
    },
    note: {
      role: 'Boss of the Thornwood',
      does: 'A great dusk moth. The eyes on her wings open and daze anyone looking at them. She circles you like a flame, sheds a ring of stinging dust and draws it shut. Last she climbs out of reach and dives onto the spot her shadow marks. At half Health she spins a cocoon: tear it open, or she bursts out of it. After that she stares twice in a row and the gap in her ring wanders.',
      strengths: [
        'Her stare hurts and dazes everyone before her who is looking her way.',
        'Her ring of dust closes in on you with one gap to leave by.',
        'Left alone in her cocoon she bursts out and throws back everyone near.',
        'Nothing reaches her in the sky. Her moonlit shadow follows you until it locks.',
      ],
      weaknesses: ['Her stare does nothing to a turned back, a raised shield, or a hero behind a tree.', 'Her heart opens after her last stare.', 'Tear her cocoon open in time and she falls out with her heart bare.', 'After her dive she lies stunned in her crater with her heart open.'],
      beat: ['When a thread of light joins you to her wings, she sees you looking. Turn and walk away until the flash.', 'Strike when her heart glows gold.', 'Leave the ring by its gap, or step out before she has closed the circle.', 'Save your hardest hits for the cocoon.', 'Walk out from under the shaft of moonlight, then run in and strike her while she is down.'],
    },
    trophy: { name: 'The Moonwing Brooch', plaque: 'Lunaveil', kind: 'cabinet', place: 'shelf-middle-right', colour: 0x278e86, trim: 0xffc76b },
  },
};
