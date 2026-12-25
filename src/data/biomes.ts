// Biomes: each has its own arena (world/), enemy roster and ladder of bosses. The wave rules
// (budget, groups, loot) in waves.ts are shared.
import { WAVES } from './waves.ts';
import type { EnemyId } from './enemies';
import type { TrackId } from './music';

export type BiomeId = 'crypt' | 'desert' | 'forest';

/** A boss on a biome's ladder: who, its short name for the Continue button, and the banner's line on its wave; and its
 *  guards, if it comes as an encounter: lesser bosses rising with it (`count` of `id`), each at the life and damage its
 *  own `EnemyDef.asGuard` gives, warding it while they stand (`BossKitDef.ward`). */
export interface BossRung {
  id: EnemyId;
  short: string;
  banner: string;
  /** an encounter's guards: who and how many, and where each rises (x, z in m), the same every time where given */
  guards?: { id: EnemyId; count: number; at?: [number, number][] };
}

/** Where the Ossuary Cantor's two guards rise: on the crypt's ring walk (18.5 m out, world/crypt.ts `ringWalk`), across
 *  the arena from each other, 36 degrees off the nearest gates, where its props leave the most room round them (the
 *  diagonals hold its spirit beacons, a guard there 0.6 m off one), the same every time (from play: "the bells should
 *  spawn in the same spots, across from each other on the map, symmetrically, on a path"). */
const GUARD_RING = 18.5, GUARD_ANGLE = 0.8 * Math.PI;
const CANTOR_GUARDS: [number, number][] = [
  [GUARD_RING * Math.cos(GUARD_ANGLE), GUARD_RING * Math.sin(GUARD_ANGLE)],
  [-GUARD_RING * Math.cos(GUARD_ANGLE), -GUARD_RING * Math.sin(GUARD_ANGLE)],
];

export interface BiomeDef {
  /** short label for the lobby picker */
  label: string;
  /** full name, shown when a run starts */
  title: string;
  /** enemy pool unlocked at wave `w`, as [enemy, weight] */
  pool(w: number): [EnemyId, number][];
  /** its bosses in the order the boss waves meet them: the first on the first boss wave (`WAVES.bossEvery`) no exception
   *  holds, the second on the next, and round again from the first when the list runs out (each time harder, by
   *  `SCALING`) */
  bosses: BossRung[];
  /** boss waves another boss holds over the ladder (`bossOfWave`): from wave `wave` and every `every` after; the ladder
   *  goes on at the next boss wave none holds */
  bossWaves?: BossWave[];
  /** minimap: shape of the boundary, colour of the spawn gates, and how its battleground is painted there
   *  (ui/minimapArena.ts): the floor's colour and what it's laid with, the rampart round it */
  minimap: { wall: 'octagon' | 'circle'; portal: string; floor: string; ground: 'flagstones' | 'moss' | 'sand'; rampart: string };
  /** what the floor (off the dais, which is stone) is made of: an arrow glances off stone and sticks in the rest (the wall's
   *  parts each say their own: `world/wall.ts`) */
  surface: { floor: 'stone' | 'earth' };
  /** its music (data/music.ts): in its lobby and between its runs' waves, and through each wave's fight */
  music: { lobby: TrackId; battle: TrackId };
}

/** A boss wave held by another boss than the biome's own: from wave `wave` (a boss wave) and every `every` waves after
 *  (a multiple of `WAVES.bossEvery`). `twin`: a second boss rising with it, sharing its life (`EnemyDef.shares`).
 *  `short` names it on the Continue button, `banner` under the wave's. */
export interface BossWave {
  wave: number;
  every: number;
  id: EnemyId;
  twin?: EnemyId;
  short: string;
  banner: string;
}

/** A boss wave's boss: who rises, and what the Continue button and the banner say. */
export interface WaveBoss { id: EnemyId; twin?: EnemyId; short: string; banner: string; guards?: BossRung['guards'] }

export const BIOMES: Record<BiomeId, BiomeDef> = {
  crypt: {
    label: 'Crypt', title: 'Crypt',
    pool: (w) => {
      const p: [EnemyId, number][] = [['imp', 3], ['husk', 4]];
      if (w >= 2) p.push(['witch', 2 + w * 0.2]);
      if (w >= 3) p.push(['brute', 0.6 + w * 0.12]);
      return p;
    },
    bosses: [
      { id: 'colossus', short: 'Colossus', banner: 'A colossal presence approaches…' },
      // (the second rung is an encounter: the Ossuary Cantor and two Bell-Wardens, its choir and its guards)
      { id: 'cantor', short: 'Ossuary Cantor', banner: 'The choir of the dead assembles…', guards: { id: 'bellwarden', count: 2, at: CANTOR_GUARDS } },
    ],
    // (the Ossuary Twins at wave 15, 35, 55...: the ladder holds every other boss wave)
    bossWaves: [{ wave: 15, every: 20, id: 'twinslab', twin: 'twinreliquary', short: 'Ossuary Twins', banner: 'Two rise, bound in bone…' }],
    minimap: { wall: 'octagon', portal: '#b050ff', floor: '#4a4850', ground: 'flagstones', rampart: '#8c8478' },
    surface: { floor: 'stone' },
    music: { lobby: 'shadowed-dusk', battle: 'crypt-motif' },
  },
  forest: {
    label: 'Forest', title: 'Thornwood',
    pool: (w) => {
      const p: [EnemyId, number][] = [['thornling', 3], ['mossback', 4]];
      if (w >= 2) p.push(['sporecaller', 2 + w * 0.2]);
      if (w >= 3) p.push(['barkhulk', 0.6 + w * 0.12]);
      return p;
    },
    bosses: [
      { id: 'thornheart', short: 'Thornheart', banner: 'The old wood wakes…' },
      { id: 'rootmother', short: 'Rootmother', banner: 'Something stirs beneath the roots…' },
      { id: 'stag', short: 'Stag of Ash', banner: 'Embers drift between the trees…' },
    ],
    minimap: { wall: 'circle', portal: '#70ff60', floor: '#34452a', ground: 'moss', rampart: '#2a3d22' },
    surface: { floor: 'earth' },
    music: { lobby: 'quiet-beginnings', battle: 'sunlit-battle' },
  },
  // (last, so the guide and the Study go on listing the Colossus and the Stag under their own battlegrounds: its two
  // bosses are borrowed, stand-ins till the desert has its own; its music the Thornwood's)
  desert: {
    label: 'Desert', title: 'Sunscour',
    pool: (w) => {
      const p: [EnemyId, number][] = [['sandnip', 3], ['linenbound', 4]];
      if (w >= 2) p.push(['dustdjinn', 2 + w * 0.2]);
      if (w >= 3) p.push(['dunestinger', 0.6 + w * 0.12]);
      return p;
    },
    bosses: [
      { id: 'colossus', short: 'Colossus', banner: 'The sand shudders underfoot…' },
      { id: 'stag', short: 'Stag of Ash', banner: 'Embers ride in on the hot wind…' },
    ],
    minimap: { wall: 'circle', portal: '#ffb02e', floor: '#b98f5c', ground: 'sand', rampart: '#9a6640' },
    surface: { floor: 'earth' },
    music: { lobby: 'quiet-beginnings', battle: 'sunlit-battle' },
  },
};

export const BIOME_IDS = Object.keys(BIOMES) as BiomeId[];

/** Whether wave `wave` is a boss wave. */
export const isBossWave = (wave: number): boolean => wave > 0 && wave % WAVES.bossEvery === 0;

/** The exception of `biome`'s that holds boss wave `wave`, if one does. */
const exceptionAt = (biome: BiomeId, wave: number): BossWave | undefined =>
  BIOMES[biome].bossWaves?.find((s) => wave >= s.wave && (wave - s.wave) % s.every === 0);

/**
 * Wave `wave`'s boss in `biome`, or null on a wave that has none: an exception's where one holds it (`bossWaves`), else
 * its ladder's next rung, the ladder going on only at the boss waves it holds (round again past its end).
 */
export function bossOfWave(biome: BiomeId, wave: number): WaveBoss | null {
  if (!isBossWave(wave)) return null;
  const special = exceptionAt(biome, wave);
  if (special) return { id: special.id, twin: special.twin, short: special.short, banner: special.banner };
  let held = 0;
  for (let w = WAVES.bossEvery; w < wave; w += WAVES.bossEvery) if (!exceptionAt(biome, w)) held++;
  const ladder = BIOMES[biome].bosses;
  return ladder[held % ladder.length];
}

/** Every boss a run in `biome` can meet: its ladder's and their guards, its exceptions' and a twin, once each. */
export function bossesOf(biome: BiomeId): EnemyId[] {
  const b = BIOMES[biome];
  const ids: EnemyId[] = b.bosses.flatMap((rung) => (rung.guards ? [rung.id, rung.guards.id] : [rung.id]));
  for (const s of b.bossWaves ?? []) ids.push(s.id, ...(s.twin ? [s.twin] : []));
  return [...new Set(ids)];
}

/** The boss a fight is counted under (records, trophies): a twin under the boss it rises with. */
export function rungBoss(id: EnemyId): EnemyId {
  for (const b of BIOME_IDS) for (const s of BIOMES[b].bossWaves ?? []) if (s.twin === id) return s.id;
  return id;
}

/** A place the arena shows: a biome a run is fought in, or the village the lobby stands in (data/village.ts). */
export type PlaceId = BiomeId | 'village';

/** The shape of a place's wall: the crypt's octagon, a ring (the thicket's), or none but what's built (the village's
 *  palisade and its entrances, `free`). */
export const wallShape = (place: PlaceId): 'octagon' | 'circle' | 'free' => (place === 'village' ? 'free' : BIOMES[place].minimap.wall);
