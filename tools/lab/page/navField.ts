// `lab navfield`: the foes' flow fields (`getField` in world/navigation.ts, a Dijkstra from the player over the
// clearance grid and the way downhill at every cell), made for the player at places all over each biome, for each
// size of foe, with the props standing and a third of them broken. Every field's directions are hashed, so an A/B
// says whether a change to how a field is made kept it to the bit; each place's field is held to the one made there
// again in another order; and a field's making is timed by the browser's own clock, over rounds of every place.
import { G } from '../../../src/state';
import { breakProp, type Prop } from '../../../src/world/destructible';
import { flowFieldForWasm, forgetFields } from '../../../src/world/navigation';
import type { BiomeId } from '../../../src/data/biomes';
import type { Lab, Report } from './lab';

/** What `lab navfield` is asked. */
export interface NavFieldOptions {
  biomes: BiomeId[];
  /** how many places the player stands at */
  places: number;
  /** how many rounds of every place are timed */
  rounds: number;
  /** the CPU this many times slower as the making is timed (1: as it is) */
  throttle: number;
  /** the player moved a cell at one place the second time: the check must catch it */
  canary: boolean;
}

/** A foe whose field is made: its body's radius (m), and the field it reads in words. */
interface Body {
  radius: number;
  says: string;
}

/** a foe of each field the game keeps (navigation.ts `SIZES`, `TRAMPLES_FROM`) */
const BODIES: Body[] = [
  { radius: 0.5, says: 'a small foe\'s (0.65 m, round the props)' },
  { radius: 0.68, says: 'a larger foe\'s (1.05 m, round the props)' },
  { radius: 0.9, says: 'a big foe\'s (1.05 m, through the props)' },
];

/** A place the player stands at (m). */
interface Place {
  x: number;
  z: number;
}

/** the turn between two places of the spiral (rad), and how far out of the wall's reach the last one lies */
const GOLDEN_TURN = Math.PI * (3 - Math.sqrt(5));
const INSIDE = 0.9;
/** the game's time between two fields (s): more than a field's refresh, so each is made again as he moves */
const BETWEEN_S = 0.25;
/** how many lines a body's places are hashed in, and how far the canary moves the player (m, a cell) */
const GROUPS = 4;
const CANARY_MOVE = 0.5;
/** the seed the run's props are rolled with: a run rolls its own (the Thornwood's stumps stand otherwise from one
 *  boot to another, and an A/B's two sides hashed two arenas) */
const ROLL_SEED = 1234;
/** a 32-bit FNV-1a hash's start and prime */
const FNV_START = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** `count` places all over the arena's floor: a spiral out from its middle, each as far out as the wall lets it. */
function placesOver(count: number): Place[] {
  const wall = G.arena.wall;
  const places: Place[] = [];
  for (let at = 0; at < count; at++) {
    const turn = at * GOLDEN_TURN;
    const x = Math.sin(turn);
    const z = Math.cos(turn);
    const out = Math.sqrt((at + 0.5) / count) * INSIDE * wall.reachAt(x, z);
    places.push({ x: x * out, z: z * out });
  }
  return places;
}

/** The field's bytes folded into `hash`. */
function folded(hash: number, values: Float32Array): number {
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  let now = hash;
  for (let at = 0; at < bytes.length; at++) now = Math.imul(now ^ bytes[at], FNV_PRIME);
  return now;
}

/** A field as read: its directions' hash, and how many of its cells have a way to the player. */
interface Read {
  hash: number;
  withWay: number;
}

/** The field a foe of `radius` reads with the player stood at `place`, made now. */
function fieldAt(place: Place, radius: number): ReturnType<typeof flowFieldForWasm> {
  G.player.pos.x = place.x;
  G.player.pos.z = place.z;
  G.time += BETWEEN_S;
  return flowFieldForWasm(radius);
}

/** The field at `place` read: null where none was made (the player outside every cell a body fits). */
function readAt(place: Place, radius: number): Read | null {
  const field = fieldAt(place, radius);
  if (!field) return null;
  let withWay = 0;
  for (let cell = 0; cell < field.dirX.length; cell++) {
    if (field.dirX[cell] !== 0 || field.dirZ[cell] !== 0) withWay++;
  }
  return { hash: folded(folded(FNV_START, field.dirX), field.dirZ) >>> 0, withWay };
}

/** A hash as eight hex digits. */
const hex = (hash: number): string => (hash >>> 0).toString(16).padStart(8, '0');

/** The places' hashes as `GROUPS` hashes, each of the places a group apart: a line names which fields moved. */
function grouped(reads: (Read | null)[]): string[] {
  const hashes = new Array<number>(GROUPS).fill(FNV_START);
  reads.forEach((read, at) => {
    const group = at % GROUPS;
    hashes[group] = Math.imul(hashes[group] ^ (read ? read.hash : 0), FNV_PRIME);
  });
  return hashes.map(hex);
}

/** The middle of `values`. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** What a body's fields came to in one state of a biome: its lines, the timed one apart, and its problems. */
interface Found {
  hashed: string;
  timed: string;
  problems: string[];
}

/** What sets a run of `ofBody` apart. */
interface Run {
  where: string;
  places: Place[];
  options: NavFieldOptions;
}

/** One body's fields at every place: hashed, held to a second making in the places' reverse order, and timed. */
function ofBody(body: Body, run: Run): Found {
  const { where, places, options } = run;
  const problems: string[] = [];
  forgetFields();
  const first = places.map((place) => readAt(place, body.radius));
  // (again from the last place to the first: a field is its grid's and its target's alone, whatever was made before)
  const moved = options.canary ? Math.floor(places.length / 2) : -1;
  const second = places.map((_, at) => {
    const from = places.length - 1 - at;
    const place = places[from];
    const stood = from === moved ? { x: place.x + CANARY_MOVE, z: place.z } : place;
    return { from, read: readAt(stood, body.radius) };
  });
  for (const { from, read } of second) {
    if (read?.hash === first[from]?.hash) continue;
    problems.push(`${where}, ${body.says}: the field at place ${from + 1} came out another made again`);
  }
  const made = first.filter((read): read is Read => read !== null);
  const withWay = made.reduce((sum, read) => sum + read.withWay, 0) / Math.max(1, made.length);
  const hashed = `${where}, ${body.says}: ${made.length} fields of ${places.length} places, `
    + `${Math.round(withWay)} cells with a way a field; hashes ${grouped(first).join(' ')}`;
  // (timed apart from the hashing, every place a round, the round's time shared out)
  const clock = window.__labClock;
  const each: number[] = [];
  for (let round = 0; round < options.rounds; round++) {
    const began = clock.realNow();
    for (const place of places) fieldAt(place, body.radius);
    each.push((clock.realNow() - began) / places.length);
  }
  const timed = `${where}, ${body.says}: a field made in ${Math.min(...each).toFixed(3)} ms at the least, `
    + `${median(each).toFixed(3)} in the middle (${options.rounds} rounds of ${places.length})`;
  return { hashed, timed, problems };
}

/** One biome's fields, its props standing and a third of them broken: its lines and its problems. */
async function inBiome(lab: Lab, biome: BiomeId, options: NavFieldOptions): Promise<Found[]> {
  await lab.prepareBiome(biome);
  if (G.arena.biome !== biome) G.arena.setBiome(biome);
  await lab.setup({ view: 'top', facing: 0, fresh: true });
  G.arena.restoreProps();
  G.arena.rollProps(ROLL_SEED);
  const places = placesOver(options.places);
  const props = G.arena.props as Prop[];
  const found: Found[] = [];
  await lab.throttle(options.throttle);
  try {
    for (const body of BODIES) found.push(ofBody(body, { where: `${biome}, its props standing`, places, options }));
    const broken = props.slice(0, Math.ceil(props.length / 3));
    for (const prop of broken) breakProp(prop);
    const where = `${biome}, ${broken.length} of its ${props.length} props broken`;
    for (const body of BODIES) found.push(ofBody(body, { where, places, options }));
  } finally {
    await lab.throttle(1);
    G.arena.restoreProps();
  }
  return found;
}

/** `lab navfield`: in each biome, every size's fields hashed, held to a second making, and timed. */
export async function navField(lab: Lab, options: NavFieldOptions): Promise<Report> {
  const found: Found[] = [];
  const stood = { x: G.player.pos.x, z: G.player.pos.z, time: G.time };
  try {
    for (const biome of options.biomes) found.push(...await inBiome(lab, biome, options));
  } finally {
    G.player.pos.x = stood.x;
    G.player.pos.z = stood.z;
    G.time = stood.time;
    forgetFields();
  }
  const problems = found.flatMap((one) => one.problems);
  const slowed = options.throttle > 1 ? `, the CPU ${options.throttle} times slower` : '';
  const lines = [
    ...found.map((one) => one.hashed),
    `the making timed by the browser's own clock${slowed} (another run's or another PC's reads otherwise):`,
    ...found.map((one) => one.timed),
  ];
  if (options.canary) {
    // (the canary's fault must be what's found: then the check passes)
    if (!problems.length) return { text: lines.join('\n'), problems: ['canary: the player moved a cell, unseen'] };
    return { text: [...lines, `canary caught: ${problems[0]}`].join('\n'), problems: [] };
  }
  return { text: lines.join('\n'), problems };
}
