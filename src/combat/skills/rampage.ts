// Rampage: the warrior with both hands empty (#400). Held, a flurry of punches as he walks on, the lead hand and the
// rear in turn, each striking what stands within `range` before him: `damage` a second at its own pace, quicker for
// his casting speed and his Frenzy as every attack is (`Player.haste`). Each blow that deals damage builds a stack of
// Frenzy, and only such blows hold its decay off (combat/frenzy.ts): held at nothing it builds and holds nothing
// (from play: "rampage should not generate frenzy when its not hitting... only when hitting"; it held the decay off
// for as long as it was held, `frenzyHolds`, gone). It builds as it lands: 5% more damage and 5% more Energy drained
// for each punch of it that has dealt a foe damage, up to twice as much (`RAMPAGE`): a punch at nothing, or at a prop,
// builds none.
import { addShake } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { gainFrenzy } from '../frenzy';
import { CLEAN_HIT, FRENZY, RAMPAGE } from '../../data/balance';
import { throwOffBalance } from '../damage';
import { stagger, sweep } from './cleave';
import { fistFells, fistMark, heatOf } from '../fistMark';
import { crackDecal } from '../../fx/effects';
import { debris } from '../../fx/particles';
import { tunable } from '../../core/tuning';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { cleanHit, punchDrive, punchSharp } from './savageFists';
import type { ChannelSkill, Needs } from './types';

type Def = Needs<'damage' | 'range' | 'arc' | 'knock'>;

interface RampageState {
  /** blows thrown so far, and the time into the next (s, at his haste's pace) */
  blows: number; into: number;
  /** its punches that have dealt a foe damage so far (props take none of it) */
  landed: number;
}

/** how much more of its damage and its drain Rampage has, `landed` punches of it landed */
const builtUp = (landed: number): number => 1 + Math.min(RAMPAGE.most, RAMPAGE.perPunch * landed);

/** the punches landed at which the ground gives under those he beats, wider each time (m): its build seen, where a light a
 *  blow would flash five times a second */
const BREAKS = new Map([[3, 1.1], [5, 1.7], [8, 2.4]]);

interface Blow { hard: number; aside: number; rise: number; shake: number; wide?: number; reels?: boolean }

/** The four blows of his combination in turn (`fistRampage` in models/warriorFists.ts): the jab, the overhand right, the
 *  lead hook, the rear uppercut. How hard each shows and shoves (1 on the whole: their damage is the same), and the way it
 *  goes: across to his left, and up. The hook takes in those at his sides too (`wide` times the arc). */
const COMBINATION = [
  { hard: 0.65, aside: 0, rise: 0.05, shake: 0.02 },
  { hard: 1.25, aside: 0.35, rise: -0.7, shake: 0.06 },
  { hard: 1.1, aside: -1.1, rise: 0.1, shake: 0.05, wide: 1.9 },
  { hard: 1, aside: 0.1, rise: 1.2, shake: 0.05, reels: true },
] as const;
/** ...and through his own eyes, where he throws straight ones by turns */
const STRAIGHTS = [
  { hard: 1, aside: -0.5, rise: 0.12, shake: 0.04 }, { hard: 1, aside: 0.5, rise: 0.12, shake: 0.04 },
  { hard: 1, aside: -0.5, rise: 0.12, shake: 0.04, wide: 1.9 }, { hard: 1, aside: 0.5, rise: 0.12, shake: 0.04, reels: true },
] as const;

/** What his blows do to those they beat, as a weapon's do (from the owner: "matching our armed fighting experience"): one that
 *  has come inside his arms is set back to their length (`gap`, its edge from his middle, m; `fades` as a knock's speed goes),
 *  and a small one whose poise breaks (`force` a blow, a
 *  weapon's 1), or that the uppercut meets, reels `metres` the way of the blow, dazed for `stun` s: rocked back, still in his
 *  reach (driven 1.3 m, several of his next blows met nobody). (They
 *  leaned on him through all of it, and hid every punch.) */
const ROCKS = tunable('rampageRocks', { gap: 1.12, fades: 6, force: 1, metres: 0.6, stun: 0.35, turn: 0.7 });

function rock(player: Player, foe: Enemy, way: { x: number; z: number }, blow: Blow): void {
  const broken = stagger(foe, player, false, ROCKS.force * blow.hard) === 1;
  if (foe.boss || foe.hero || foe.guard || foe.standIn || foe.def.dummy || !(broken || blow.reels)) return;
  if ((foe.def.heft ?? 1) > (player.cls.knocksUpTo ?? Infinity)) return;
  // (round with the hook, straight back from the rest)
  const x = way.x + way.z * blow.aside, z = way.z - way.x * blow.aside, long = Math.hypot(x, z);
  throwOffBalance(foe, { x: x / long, z: z / long }, ROCKS.metres, ROCKS.stun, player, blow.aside * ROCKS.turn);
}

/** ...and every this many landed, those it beats go down (the last of `BREAKS`) */
const FELLS = 8;

function breakUnder(player: Player, landed: number): void {
  const size = BREAKS.get(landed);
  if (!size) return;
  const at = { x: player.pos.x + Math.sin(player.facing) * 1.2, y: 0, z: player.pos.z + Math.cos(player.facing) * 1.2 };
  crackDecal(at, { size, color: heatOf(player.frenzy + landed), intensity: player.eyes ? 0.5 : 0.7, life: 1.5 });
  debris(at, { count: Math.round(5 * size), speed: 3 + size });
}

/** a blow every this long at the skill's own pace (s); the share of a blow's time it lands at */
const PACE = RAMPAGE.pace, LANDS = 0.5;

const skill: ChannelSkill<RampageState> = {
  anim: 'rampage',
  channel: true,
  // (each blow its share of the damage a second at the skill's own pace, thrown faster at a higher casting speed)
  hits(rawDef, stats) {
    const def = rawDef as Def;
    const rate = (1 + stats.castSpeed / 100) / PACE, top = 1 + RAMPAGE.most, clean = 1 + CLEAN_HIT.bonus;
    const most = `${Math.round(RAMPAGE.most * 100)}%`, each = `${Math.round(RAMPAGE.perPunch * 100)}%`;
    // (each from its first blow's to its most, after punches enough landed: a blow partway between falls inside it)
    const punches = Math.round(RAMPAGE.most / RAMPAGE.perPunch);
    const built = `at its most, ${punches} punches landed: ${each} more each punch landed, up to ${most}`;
    return [
      { per: 'blow', base: def.damage * PACE * top, least: 1 / top, rate, type: 'physical', note: built },
      { per: 'clean blow', base: def.damage * PACE * top * clean, least: 1 / top, rate, type: 'physical', note: "at arm's length" },
    ];
  },
  start: () => ({ blows: 0, into: 0, landed: 0 }),
  drainScale: (st) => builtUp(st.landed),
  pose(_player, _def, st, action) { action.beat = st.blows + st.into / PACE; },
  tick(player, rawDef, dt, st) {
    const def = rawDef as Def;
    const before = st.into, land = PACE * LANDS;
    // (each blow heard as it's thrown, its air peaking as it lands)
    if (before === 0) sfx.punch(land / player.haste, st.blows % 2 ? 1 : -1);
    st.into += dt * player.haste;
    if (before < land && st.into >= land) {
      const heat = player.frenzy, way = { x: Math.sin(player.facing), z: Math.cos(player.facing) };
      const own = player.eyes ? STRAIGHTS : COMBINATION, blow: Blow = own[st.blows % own.length];
      let dealt = 0;
      const met: Enemy[] = [];
      const hits = sweep(player, { ...def, arc: def.arc * (blow.wide ?? 1), damage: def.damage * PACE * builtUp(st.landed) }, player.facing, {
        knock: def.knock * blow.hard, blow: { dir: way, lift: 0.2 }, scale: cleanHit, sharp: punchSharp(punchDrive(player, player.facing)), knockBy: (gap) => Math.max(def.knock * blow.hard, (ROCKS.gap - gap) * ROCKS.fades),
        mark: (e, k, took) => {
          met.push(e);
          if (took > 0) rock(player, e, way, blow);
          // (its build shown by the ground: grown with it too, five bursts a second ran together into one red cloud)
          fistMark(player, e, heat, (k > 1 ? 0.8 : 0.68) * blow.hard, blow.aside, blow.rise);
        },
        dealt: (amount) => { dealt += amount; },
      });
      if (hits) {
        sfx.punchLand(st.blows % 2 ? 1 : -1, heat / FRENZY.cap);
        if (heat >= FRENZY.cap / 2 && Math.random() < 0.25) sfx.grunt(heat / FRENZY.cap);
        if (player.local) addShake(blow.shake);
        // (a stack, and a step of its build, only for a blow that dealt a foe damage: one on a foe that can't be hurt
        // builds neither, and a prop is never dealt through `hitEnemy`)
        if (dealt > 0) breakUnder(player, ++st.landed);
        if (dealt > 0 && st.landed % FELLS === 0) for (const foe of met) fistFells(player, foe, way);
        if (dealt > 0) gainFrenzy(player, def.frenzy ?? 0);
      }
    }
    if (st.into >= PACE) {
      st.into -= PACE;
      st.blows++;
      sfx.punch(Math.max(0, land - st.into) / player.haste, st.blows % 2 ? 1 : -1);
    }
  },
  stop() {},
};

export default skill;
