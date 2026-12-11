// The war table before the training yard's fence (#995; its spot data/village.ts `WAR_TABLE_SPOT`): a custom battle set
// up on a sand table, the training grounds' wave with its foes chosen. Its object is data/places/warTable.ts, its
// model world/places/warTable.ts, its card
// ui/warTable.ts; the run reads the knobs it sets (`RunState.topts.knobs`, game/run.ts `buildWave`, entities/enemy.ts).
// From the issue: "Add Custom Game Mode With Customizable Waves"; from play, "Have a physical location for it".
// A custom battle stakes nothing, as the training grounds don't: no loot, score, records or progress.
import { BIOMES, type BiomeId } from './biomes';
import { ENEMIES, type EnemyId } from './enemies';
import { WAVES } from './waves';
import type { WaveKnobs } from '../types';

/** A step of a knob: its name on the card, and what it multiplies. */
export interface KnobStep { name: string; mult: number }
/** A step of the foes' might: its name, and what it multiplies their life and their blows by. */
export interface MightStep { name: string; life: number; damage: number }

/** The war table's knobs, step by step (`WaveKnobs` holds each one's index), the usual step of each the wave as a run
 *  fights it. */
export const WAR_TABLE = {
  /** how many foes the wave sends, of its usual number (the most alive at once stays the wave's, `WAVES.maxAlive`) */
  foes: [
    { name: 'Few', mult: 0.5 }, { name: 'Usual', mult: 1 }, { name: 'More', mult: 1.5 }, { name: 'Many', mult: 2 },
    { name: 'Horde', mult: 3 }, { name: 'Legion', mult: 5 },
  ] as readonly KnobStep[],
  /** how hard they are to fell and how hard they hit, of the wave's usual (their hits land only with Foe damage on) */
  might: [
    { name: 'Feeble', life: 0.5, damage: 0.5 }, { name: 'Usual', life: 1, damage: 1 },
    { name: 'Hardened', life: 1.6, damage: 1.3 }, { name: 'Brutal', life: 2.5, damage: 1.6 },
    { name: 'Deadly', life: 4, damage: 2 },
  ] as readonly MightStep[],
  /** how often a foe comes as a champion (a named hero foe: bigger, tougher, harder hitting), of the wave's chance */
  champions: [{ name: 'None', mult: 0 }, { name: 'Usual', mult: 1 }, { name: 'Many', mult: 3 }] as readonly KnobStep[],
  /** each knob's usual step */
  usual: { foes: 1, might: 1, champions: 1 },
  /** the most groups a wave's foes come in (a wave's own are 2 to 5: a horde comes in more, not in bigger crowds) */
  groupsMost: 14,
  /** the highest a champion's chance goes, Many or not */
  championsMost: 0.6,
};

/** The wave as a run fights it: every foe of the battleground, at its usual number and might, its boss on. */
export const usualKnobs = (): WaveKnobs => ({ ...WAR_TABLE.usual, boss: true, kinds: null });

/** The knobs as the run reads them: each step's multipliers. */
export interface WaveTerms { foes: number; life: number; damage: number; champions: number; boss: boolean; kinds: readonly EnemyId[] | null }

/** What `k` asks of a wave, its steps read off `WAR_TABLE` (a step out of range clamped, as told over the link). */
export function waveTerms(k: WaveKnobs): WaveTerms {
  const at = <T>(list: readonly T[], i: number): T => list[Math.min(Math.max(Math.round(i), 0), list.length - 1)];
  const might = at(WAR_TABLE.might, k.might);
  return {
    foes: at(WAR_TABLE.foes, k.foes).mult, life: might.life, damage: might.damage,
    champions: at(WAR_TABLE.champions, k.champions).mult, boss: k.boss, kinds: k.kinds,
  };
}

/** The battleground's foes the war table offers (its pool at the training grounds' last wave: each foe it ever sends
 *  but its bosses), in the pool's order. */
export const rosterOf = (biome: BiomeId): EnemyId[] => BIOMES[biome].pool(WAVES.trainingMost).map(([id]) => id);

/** What a custom wave `w` draws its foes from: the battleground's pool cut to `kinds` (a foe the wave would not send
 *  yet at its weight on the first wave it does), or the wave's own pool where none of them is the battleground's. */
export function customPool(biome: BiomeId, w: number, kinds: readonly EnemyId[] | null): [EnemyId, number][] {
  const own = BIOMES[biome].pool(w);
  if (!kinds) return own;
  const roster = rosterOf(biome);
  const picked = kinds.filter((id) => roster.includes(id) && !ENEMIES[id].boss);
  if (!picked.length) return own;
  return picked.map((id) => {
    const at = own.find(([k]) => k === id);
    if (at) return [id, at[1]];
    let first = w;
    while (first < WAVES.trainingMost && !BIOMES[biome].pool(first).some(([k]) => k === id)) first++;
    return [id, BIOMES[biome].pool(first).find(([k]) => k === id)?.[1] ?? 1];
  });
}

/** About how many foes custom wave `w` sends but its boss, for the card's line (one party's: a party meets more). */
export function foesAbout(biome: BiomeId, w: number, k: WaveKnobs): number {
  const t = waveTerms(k), pool = customPool(biome, w, t.kinds);
  const total = pool.reduce((s, [, n]) => s + Math.max(0, n), 0) || 1;
  const cost = pool.reduce((s, [id, n]) => s + ENEMIES[id].cost * Math.max(0, n), 0) / total;
  const budget = WAVES.budget(w) * t.foes * (w % WAVES.bossEvery === 0 && t.boss ? 0.55 : 1);
  return Math.max(1, Math.ceil(budget / cost));
}

/** The groups custom wave `w` comes in: the wave's own, more for more foes. */
export const customGroups = (w: number, foes: number): number =>
  Math.min(WAR_TABLE.groupsMost, Math.max(1, Math.round(WAVES.groups(w) * Math.max(1, foes))));
