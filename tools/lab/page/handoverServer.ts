// The fight's server as `lab handover` plays it (handover.ts): what it tells a guest, by hand. Every case has the same
// wave: four foes up, by the server's numbers, more to come.
import { G } from '../../../src/state';
import type { WorldMessage } from '../../../src/net/sync';
import { bossOfWave } from '../../../src/data/biomes';
import type { EnemyId } from '../../../src/data/enemies';
import { itemsOf } from './bankFull';

/** Server event delivered during a simulated handover. */
export type WorldEvent = NonNullable<WorldMessage['x']>[number];
type Count = { kills: number; remaining: number };

/** the wave fought, and the server's clock as this game shows it and as it speaks last */
export const WAVE = 5;
/** Time of the visible server sample in milliseconds. */
export const SHOWN_MS = 1000;
/** Time of the final server sample in milliseconds. */
export const LAST_MS = 1150;
/** the foes the server has standing, the two it fells last, the one it adds then, and a boss's number */
export const FOE: EnemyId = 'husk';
/** Enemy IDs alive before the handover. */
export const STANDING = [9001, 9002, 9003, 9004];
/** Enemies that die during the handover. */
export const FELLED = STANDING.slice(0, 2);
/** ID of the enemy arriving late in the handover. */
export const LATE = 9005;
const BOSS = 9006;
const FOE_LIFE = 5000;
/** kills and foes left in the wave as the server had them at the moment shown */
export const BEFORE: Count = { kills: 2, remaining: 10 };
/** the server's own number for the item found, kept by every game (net/sync.ts `lootFrom`) */
export const FOUND_ID = `o${'5'.repeat(32)}`;

const phaseRow = { fighting: 1, cleared: 2 };

/** Foe `id`'s place, on a ring far from the hero. */
function placeOf(id: number): { x: number; z: number } {
  const turn = (id % 10) * 1.1;
  return { x: Math.cos(turn) * 14, z: Math.sin(turn) * 14 };
}

const spawnOf = (id: number, type: EnemyId, name: string): WorldEvent => ({
  k: 'spawn', id, ty: type, h: 0, n: name, ...placeOf(id), f: 0, ml: FOE_LIFE, w: WAVE, tr: 0,
});
/** Build a Husk spawn event for the given enemy ID. */
export const spawn = (id: number): WorldEvent => spawnOf(id, FOE, 'Husk');
/** Build a death event for the given enemy ID. */
export const fall = (id: number): WorldEvent => ({ k: 'die', id });
const cleared: WorldEvent = { k: 'clear' };

/** The wave's boss come, and felled. */
export function boss(): { comes: WorldEvent; falls: WorldEvent } {
  const type = bossOfWave(G.arena.biome, WAVE)?.id;
  if (!type) throw new Error(`handover: no boss comes on wave ${WAVE} of ${G.arena.biome}`);
  return { comes: spawnOf(BOSS, type, 'The boss'), falls: fall(BOSS) };
}

/** An item for this game's hero: found in the wave, of the wave's reward or beside it, or a boss's drop. */
export function loot(kind: 'found' | 'reward' | 'boss' | 'bonus'): WorldEvent {
  const [item] = itemsOf(1, WAVE, 'rare');
  const mark = { found: {}, reward: { w: 1 }, boss: { w: 2 }, bonus: { w: 3 } }[kind];
  return { k: 'loot', s: G.player.slot, item: kind === 'found' ? { ...item, id: FOUND_ID } : item, ...mark };
}

/** Where the server's run stands: its turn, its count, and the foes it has up. */
export function standings(phase: keyof typeof phaseRow, count: Count, up: number[]): WorldMessage['s'] {
  return {
    r: [WAVE, phaseRow[phase], 0, 12, 0, 1, count.kills, count.remaining, 0, 0],
    v: [],
    p: [],
    e: up.map((id) => [id, placeOf(id).x, placeOf(id).z, 0, FOE_LIFE, '', 0, 0, 0]),
    a: [],
  };
}

/** The wave under way, as it stands at the moment shown. */
export const waveUnderWay = (more: WorldEvent[] = []): WorldMessage => ({
  t: SHOWN_MS - 100, x: [...STANDING.map(spawn), ...more], s: standings('fighting', BEFORE, STANDING),
});

/** In its last moment: two foes felled, an item found, a foe risen. */
export const lastOfFight = (): WorldMessage[] => [
  { t: LAST_MS - 50, x: [...FELLED.map(fall), loot('found')] },
  {
    t: LAST_MS,
    x: [spawn(LATE)],
    s: standings('fighting', { kills: BEFORE.kills + FELLED.length, remaining: BEFORE.remaining - FELLED.length },
      [...STANDING.slice(FELLED.length), LATE]),
  },
];

/** The wave won at `at`, its last foes felled with `more` said in the same breath. */
export const waveWon = (at: number, more: WorldEvent[] = []): WorldMessage => ({
  t: at,
  x: [...STANDING.map(fall), ...more, cleared],
  s: standings('cleared', { kills: BEFORE.kills + STANDING.length, remaining: 0 }, []),
});
