// What the warband's cards show (ui/screens/warband): the wave's kinds of foes a player may possess, each with those
// standing and how many are still to come. A kind keeps its card till the wave is over, its last foe fallen, and its
// place among the others: a card gone or moved under the pointer had the next click take another kind.
import { G } from '../../../state';
import { ENEMIES, type EnemyId } from '../../../data/enemies';
import { cannotPossess, possessorOf } from '../../../net/versus';
import { comingFoes, playable } from '../../../net/versusMuster';
import type { Enemy } from '../../../entities/enemy';

/** One kind of the wave's foes. */
export interface Kind {
  id: EnemyId;
  /** those in the arena, the rising among them */
  foes: Enemy[];
  coming: number;
  /** the one a click takes: the healthiest a player may possess now (none: nobody to take yet) */
  best: Enemy | null;
}

const seen = { wave: -1, run: null as unknown, kinds: [] as EnemyId[] };

/** The most prized first: bosses, then the dearest to a wave, then by name. */
function before(a: EnemyId, b: EnemyId): number {
  const boss = Number(!!ENEMIES[b].boss) - Number(!!ENEMIES[a].boss);
  return boss || ENEMIES[b].cost - ENEMIES[a].cost || ENEMIES[a].name.localeCompare(ENEMIES[b].name);
}

/** A lab canary's switch: off, a card takes its kind's weakest. */
export const CARD_TAKES = { healthiest: true };

/** The healthiest of `foes` this game's player may possess. */
export function healthiest(foes: readonly Enemy[]): Enemy | null {
  let best: Enemy | null = null;
  const sign = CARD_TAKES.healthiest ? 1 : -1;
  for (const foe of foes) if (!cannotPossess(foe) && (!best || (foe.life - best.life) * sign > 0)) best = foe;
  return best;
}

/** The wave's kinds as they stand now, in the order their cards keep. */
export function kindsNow(): Kind[] {
  const run = G.run;
  if (!run) return [];
  if (seen.run !== run || seen.wave !== run.wave) {
    seen.run = run;
    seen.wave = run.wave;
    seen.kinds = [];
  }
  const standing = new Map<EnemyId, Enemy[]>();
  for (const foe of G.enemies) {
    if (!foe.alive || foe.standIn || !playable(foe.type)) continue;
    const kin = standing.get(foe.type);
    if (kin) kin.push(foe);
    else standing.set(foe.type, [foe]);
  }
  const coming = comingFoes();
  const known = seen.kinds.length;
  for (const id of [...standing.keys(), ...coming.keys()]) if (!seen.kinds.includes(id)) seen.kinds.push(id);
  if (seen.kinds.length !== known) seen.kinds.sort(before);
  return seen.kinds.map((id) => {
    const foes = standing.get(id) ?? [];
    return { id, foes, coming: coming.get(id) ?? 0, best: healthiest(foes) };
  });
}

/** A kind's name on its card, its article left off. */
export const kindName = (id: EnemyId): string => ENEMIES[id].name.replace(/^The /, '');

/** How whole foe `foe` is, 0 to 1. */
export const wholeness = (foe: Enemy): number => Math.max(0, Math.min(1, foe.life / foe.maxLife));

/** the reach (m) from which a foe fights from afar rather than at arm's length */
const FROM_AFAR = 6;
/** Whether a kind of foe fights from afar. */
export const isRanged = (id: EnemyId): boolean => ENEMIES[id].range >= FROM_AFAR;

/** How strong a kind is, 1 to 3 by what a wave pays for one (a foe no wave buys, a guard, the most), 4 a boss. */
export function mightOf(id: EnemyId): 1 | 2 | 3 | 4 {
  const { boss, cost } = ENEMIES[id];
  if (boss) return 4;
  if (cost === 0 || cost >= 4) return 3;
  return cost >= 2 ? 2 : 1;
}

/** A foe's health in figures, up to the next whole one: a sliver left reads 1. */
export const healthOf = (foe: Enemy): string => Math.max(0, Math.ceil(foe.life)).toLocaleString('en-US');

/** What a foe is doing, on its cell: who plays it, rising, or how far it is from the nearest hero. */
export function doingOf(foe: Enemy): string {
  if (!foe.alive) return 'Fallen';
  const by = possessorOf(foe);
  if (by) return by;
  if (cannotPossess(foe)) return 'Rising';
  let near = Infinity;
  for (const hero of G.players) {
    if (!hero.active) continue;
    near = Math.min(near, Math.hypot(hero.pos.x - foe.pos.x, hero.pos.z - foe.pos.z));
  }
  return Number.isFinite(near) ? `${Math.round(near)} m` : 'Ready';
}
