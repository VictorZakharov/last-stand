// The village's birds going about (data/villageBirds.ts says which and where): a flock feeds on its bit of ground, pecking
// and hopping; whoever walks up to it puts it up, each bird a moment after the other, to a tree's fork, a roof or other
// ground, and it comes back once he's gone and goes on as before. Swallows hawk over the roofs all day. A party sees
// the same birds (net/villageLink.ts): what one does on the ground goes by the village's one clock, and the game that
// leads says only when one takes off, from where and to which of its places. All of them are one draw
// (engine/looks/birds.ts), posed here by a row of numbers each.
import { DoubleSide, LitMaterial, Mesh, Vec3 } from '../engine/api/index.ts';
import { rustLook } from '../engine/custom';
import { birdsLook } from '../engine/looks/birds';
import { G } from '../state';
import { seeThrough } from '../core/seeThrough';
import { mulberry } from '../util';
import { birds as songs } from '../core/sounds/birds';
import { hearthfinch } from '../core/sounds/hearthfinch';
import { BIRD_HABITS, FLOCKS, SWALLOWS, type BirdPlace, type Flock } from '../data/villageBirds';
import { heroesOutdoors, leadsVillage, shareLife, villageClock } from '../net/villageLink';
import { BIRDS, BIRD_KINDS, birdsGeometry, type BirdKind } from '../world/birds/model';
import { groundHeight } from '../world/ground';
import { roamers } from '../world/places/oddments';
import { wallHit } from '../world/wall';
import { buildLater } from './behind';

interface Point { x: number; y: number; z: number }
/** A bird: its flock, its own dice, and the flight it's on or came by: from where, to which of its places, and when it
 *  left (s, the village's clock). */
interface Bird {
  flock: Flock; kind: Flock['kind']; n: number; seed: number; places: Point[]; from: Point; to: number; left: number;
  /** when it next goes somewhere of its own accord, or tries for its ground again (s) */
  until: number;
  told: number; flights: number; sang: number; facing: number;
}
const flown: Bird[] = [];
let rows = new Float32Array(0);
const rng = mulberry(412);
const TAU = Math.PI * 2;
const dice = (a: number, b: number): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a: number, b: number, x: number): number => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** which of its places are ground: the first two */
const ground = (place: number): boolean => place < 2;

/** How high what stands at (x, z) is: a roof, a tree's fork; the ground where nothing does. */
function topAt({ x, z, up }: BirdPlace): number {
  const hit = wallHit(), floor = groundHeight(x, z);
  return up && G.arena.wall.cast(new Vec3(x, 18, z), new Vec3(x + 0.01, floor + 0.1, z), hit, true, true) ? hit.point.y + 0.03 : floor;
}

// --- its flight -----------------------------------------------------------------------------------------------------

const far = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** how long it takes to get up to its speed (s): a jump off its feet, then its wings */
const SETS_OFF = 0.6;
const lasts = (b: Bird): number => 0.85 + far(b.from, b.places[b.to]) / BIRD_HABITS[b.kind].flies;
const aloft = (b: Bird, t: number): boolean => t < b.left + lasts(b);
/** Where it is `u` of its way through its flight: up and out, over the roofs, and down onto its place. */
function along(b: Bird, u: number, into: Point): Point {
  const to = b.places[b.to], { from } = b, d = Math.hypot(to.x - from.x, to.z - from.z), side = (dice(b.seed, b.flights) - 0.5) * Math.min(9, d * 0.5);
  // (gathering speed as it leaves the ground, and slowing onto its place)
  const w = Math.min(0.5, SETS_OFF / lasts(b)), q = (u < w ? u * u / (2 * w) : u - w / 2) / (1 - w / 2);
  const s = q * (1.55 - 0.55 * q * q), r = 1 - s, high = Math.max(from.y, to.y) + 1 + Math.min(6.5, d * 0.26), nx = d > 0.01 ? -(to.z - from.z) / d : 0, nz = d > 0.01 ? (to.x - from.x) / d : 0;
  const c1 = 3 * r * r * s, c2 = 3 * r * s * s, a = r * r * r, e = s * s * s;
  into.x = a * from.x + c1 * (from.x + (to.x - from.x) * 0.27 + nx * side) + c2 * (from.x + (to.x - from.x) * 0.84 + nx * side * 0.6) + e * to.x;
  into.z = a * from.z + c1 * (from.z + (to.z - from.z) * 0.27 + nz * side) + c2 * (from.z + (to.z - from.z) * 0.84 + nz * side * 0.6) + e * to.z;
  into.y = a * from.y + c1 * (from.y + (high - from.y) * 0.64) + c2 * (to.y + (high - to.y) * 0.9) + e * to.y;
  return into;
}

/** Off it goes to `to`, `wait` seconds from now. */
function takesOff(b: Bird, to: number, t: number, wait: number): void {
  const at = whereNow(b, t);
  b.from = { x: at.x, y: at.y, z: at.z };
  b.to = to;
  b.left = t + wait;
  b.flights++;
  b.until = b.left + lasts(b) + (ground(to) ? 35 + rng() * 60 : 11 + rng() * 12);
}

// --- on the ground ----------------------------------------------------------------------------------------------------

/** how long it stays at a spot before it hops on (s), how far about its place it goes (m), and how long a hop is (m, s) */
const STAYS = 1.9, ABOUT = 0.95, HOP = { far: 0.26, lasts: 0.17 }, WALKS = 0.42;
/** The `k`th spot it feeds at about its place. */
const spot = (b: Bird, k: number, at: Point): [number, number] => {
  const a = b.seed * 2.1 + k * 0.83 + dice(b.seed, k) * 0.9, r = ABOUT * (0.3 + 0.7 * dice(b.seed + 3, k));
  return [at.x + Math.sin(a) * r, at.z + Math.cos(a * 1.13) * r];
};
interface Standing extends Point { facing: number; high: number; goes: number; pecks: number; into: number }
const stood: Standing = { x: 0, y: 0, z: 0, facing: 0, high: 0, goes: 0, pecks: 0, into: 0 };
/** Where it is about its ground at `t`, by the clock alone. */
function feeds(b: Bird, at: Point, t: number): Standing {
  const turn = t / STAYS + b.seed * 0.37, k = Math.floor(turn), into = (turn - k) * STAYS, [ax, az] = spot(b, k - 1, at), [x, z] = spot(b, k, at);
  const d = Math.hypot(x - ax, z - az), walks = BIRD_HABITS[b.kind].walks, hops = Math.max(1, Math.ceil(d / HOP.far)), takes = walks ? d / WALKS : hops * (HOP.lasts + 0.05), u = Math.min(1, into / Math.min(STAYS * 0.8, takes));
  const h = u * hops, one = Math.min(1, (h - Math.floor(h)) / 0.77), share = walks || u >= 1 ? u : (Math.floor(h) + one) / hops;
  stood.x = ax + (x - ax) * share;
  stood.z = az + (z - az) * share;
  stood.high = walks || u >= 1 ? 0 : Math.sin(Math.PI * one) * 0.05;
  stood.y = groundHeight(stood.x, stood.z) + stood.high;
  stood.facing = Math.atan2(x - ax, z - az);
  stood.goes = u < 1 ? 1 : 0;
  stood.into = into;
  // (three or four quick pecks once it's there, most times)
  const since = into - Math.min(STAYS * 0.8, takes);
  stood.pecks = since > 0.15 && dice(b.seed + 7, k) < 0.7 ? Math.max(0, Math.sin((since - 0.15) * 11)) * smooth(0.15, 0.25, since) : 0;
  return stood;
}
const HERE: Point = { x: 0, y: 0, z: 0 };
function whereNow(b: Bird, t: number): Point {
  if (t < b.left) return b.from;
  if (aloft(b, t)) return along(b, (t - b.left) / lasts(b), HERE);
  return ground(b.to) ? feeds(b, b.places[b.to], t) : b.places[b.to];
}

// --- its thoughts: the leading game's alone -----------------------------------------------------------------------------

const last = new WeakMap<object, { x: number; z: number; speed: number }>();
/** The heroes about, how fast each goes. */
function heroes(dt: number): { x: number; z: number; speed: number }[] {
  return heroesOutdoors().map((p) => {
    const { x, z } = p.pos, h = last.get(p) ?? { x, z, speed: 0 };
    h.speed += (Math.min(9, Math.hypot(x - h.x, z - h.z) / Math.max(dt, 1e-3)) - h.speed) * Math.min(1, dt * 9);
    h.x = x;
    h.z = z;
    last.set(p, h);
    return h;
  });
}
const nearBy = (at: Point, about: readonly { x: number; z: number }[], within: number): boolean => about.some((h) => Math.hypot(h.x - at.x, h.z - at.z) < within);

function thinks(t: number, about: readonly { x: number; z: number; speed: number }[]): void {
  for (const b of flown) {
    const { shy, still } = BIRD_HABITS[b.kind], up = aloft(b, t), to = b.places[b.to];
    if (up) {
      // (somebody stood where it was coming down: on up to a perch instead)
      if (ground(b.to) && b.left + lasts(b) - t < 0.9 && t > b.left && nearBy(to, about, still + 0.8)) takesOff(b, perch(b), t, 0);
      continue;
    }
    const at = whereNow(b, t), scared = at.y < 3 + groundHeight(at.x, at.z) && about.some((h) => Math.hypot(h.x - at.x, h.z - at.z) < (h.speed > 0.5 ? shy : still));
    if (scared) {
      // (one up, all up, each a moment after the last)
      for (const other of flown) if (other.flock === b.flock && ground(other.to) && !aloft(other, t) && far(whereNow(other, t), at) < 5) takesOff(other, perch(other), t, other === b ? 0 : 0.08 + rng() * 0.34);
      continue;
    }
    if (t < b.until) continue;
    // (back to its ground if there's nobody by it, or to the other; from its ground, somewhere else for a change)
    const clear = [0, 1].filter((k) => !nearBy(b.places[k], about, shy + 1.6));
    if (ground(b.to)) { const next = rng() < 0.45 ? 1 - b.to : perch(b); together(b, next, t); }
    else if (clear.length) together(b, clear[0], t);
    else b.until = t + 5 + rng() * 4;
  }
}
const perch = (b: Bird): number => 2 + Math.floor(rng() * (b.places.length - 2));
/** Its flock with it, those stood as it is. */
function together(b: Bird, to: number, t: number): void {
  for (const other of flown) if (other === b || (other.flock === b.flock && ground(other.to) === ground(b.to) && !aloft(other, t))) takesOff(other, ground(to) ? to : other === b ? to : perch(other), t, other === b ? 0 : 0.15 + rng() * 0.9);
}

// --- each held as it's seen: every game's -------------------------------------------------------------------------------

/** how long a wing takes to open and to shut (s) */
const OPENS = 0.1, SHUTS = 0.16;
const BEFORE: Point = { x: 0, y: 0, z: 0 }, AFTER: Point = { x: 0, y: 0, z: 0 };

function lay(k: number, at: Point, facing: number, leans: number, banks: number, out: number, phase: number, much: number, turns: number, nods: number, fan: number, kind: BirdKind, lift: number, tucked: number): void {
  rows.set([at.x, at.y, at.z, facing, leans, banks, out, phase, much, turns, nods, fan, BIRDS[kind].body, BIRD_KINDS.indexOf(kind), lift, tucked], k * 16);
}

function show(b: Bird, k: number, t: number, dt: number): void {
  const { beats } = BIRD_HABITS[b.kind], metres = Math.hypot(G.player.pos.x - b.from.x, G.player.pos.z - b.from.z);
  if (t >= b.left && t - dt < b.left && b.flights) hearthfinch.sing('wings', 0.4 + metres * 0.35);
  if (t >= b.left && aloft(b, t)) {
    const long = lasts(b), age = t - b.left, u = age / long, at = along(b, u, HERE), e = 0.012;
    const p = along(b, Math.max(0, u - e), BEFORE), q = along(b, Math.min(1, u + e), AFTER), dx = q.x - p.x, dz = q.z - p.z, flat = Math.hypot(dx, dz), climb = Math.atan2(q.y - p.y, Math.max(flat, 1e-3));
    const wants = flat > 0.02 ? Math.atan2(dx, dz) : b.facing, turn = wrap(wants - b.facing);
    b.facing += turn * (1 - Math.exp(-dt * 11));
    // (it beats all the way up, then in bursts, a small bird shutting its wings between them; and hard again as it comes
    // down, its body thrown back, its tail spread and its feet out)
    const lands = smooth(long - 0.55, long - 0.15, age), up = 1 - smooth(0.5, 1.1, age), burst = Math.max(up, lands, smooth(-0.35, 0.05, Math.sin(t * 3.1 + b.seed))), small = BIRDS[b.kind].body < 0.15;
    const out = smooth(0, OPENS, age) * (1 - smooth(long - SHUTS * 0.6, long, age)) * (small ? 0.25 + 0.75 * burst : 1);
    lay(k, at, b.facing, -climb * 0.75 - lands * 0.75 - up * 0.2, Math.max(-0.7, Math.min(0.7, -turn * 2.2)), out, age * beats * TAU * 0.85, (0.12 + 0.88 * burst) * (0.85 + 0.25 * lands), 0, climb * 0.45 + lands * 0.5, 0.25 + 0.75 * Math.max(lands, up * 0.5), b.kind, -0.1 - lands * 0.35, 1 - lands);
    return;
  }
  const landed = t < b.left ? 9 : t - b.left - lasts(b), settles = Math.max(0, 1 - landed / 0.35), breath = Math.sin(t * 5.5 + b.seed) * 0.012;
  // (its head goes from one look to the next in a flick)
  const look = Math.floor(t * 1.15 + b.seed), flick = smooth(0, 0.1, (t * 1.15 + b.seed - look) / 1.15), glance = (n: number): number => (dice(b.seed + 11, n) - 0.5) * 2.1, turns = glance(look - 1) + (glance(look) - glance(look - 1)) * flick;
  if (ground(b.to) || t < b.left) {
    const at = t < b.left && !ground(b.to) ? { ...feedsFrom(b, t) } : feeds(b, b.places[b.to], t);
    const turn = wrap(at.facing - b.facing);
    b.facing += turn * (1 - Math.exp(-dt * 14));
    const bob = BIRD_HABITS[b.kind].walks && at.goes ? Math.sin(t * 17) * 0.13 : 0;
    lay(k, at, b.facing, -0.22 + breath + at.pecks * 0.62 + at.high * 2, 0, settles * 0.5, 0, 0, at.goes || at.pecks > 0.02 ? 0 : turns, at.pecks * 0.75 + 0.1 + bob, 0.05 + settles * 0.6, b.kind, 0.1 + Math.max(0, Math.sin(t * 3 + b.seed)) ** 12 * 0.35, 0);
  } else {
    // (perched: it looks about, and now and then draws a feather through its bill)
    const at = b.places[b.to], n = Math.floor(t / 7 + b.seed), into = (t / 7 + b.seed - n) * 7, preens = dice(b.seed + 5, n) < 0.4 ? smooth(1, 1.5, into) * (1 - smooth(4.2, 4.7, into)) : 0, side = dice(b.seed + 9, n) < 0.5 ? -1 : 1;
    const wants = b.seed * 1.7 + (dice(b.seed + 2, Math.floor(t / 11)) - 0.5) * 2.4;
    b.facing += wrap(wants - b.facing) * (1 - Math.exp(-dt * 6));
    const sings = sung(b, t);
    lay(k, at, b.facing, -0.42 + breath + settles * 0.3 - sings * 0.12, 0, settles * 0.45, 0, 0, turns * (1 - preens) + side * 2.35 * preens, 0.18 * (1 - preens) - sings * 0.42 + preens * (0.55 + 0.12 * Math.sin(t * 15)), 0.05 + settles * 0.6, b.kind, -0.12 + Math.max(0, Math.sin(t * 2.1 + b.seed)) ** 14 * 0.4, 0);
  }
}
/** Where one that's about to go stands meanwhile: as it was as it was put up. */
const feedsFrom = (b: Bird, t: number): Standing => ({ ...feeds(b, b.from, t), x: b.from.x, y: b.from.y, z: b.from.z, high: 0, goes: 0, pecks: 0 });

/** how often one sings from its perch (s) */
const SINGS = 9;
/** Its head thrown back as it sings, from a perch: a phrase now and then, heard from near. */
function sung(b: Bird, t: number): number {
  if (b.kind === 'dove' || b.kind === 'magpie') return 0;
  const n = Math.floor(t / SINGS + b.seed), into = (t / SINGS + b.seed - n) * SINGS;
  if (dice(b.seed + 21, n) > 0.55 || G.arena.village.night > 0.5) return 0;
  if (into < 0.4 && b.sang !== n) {
    b.sang = n;
    const at = b.places[b.to], metres = Math.hypot(G.player.pos.x - at.x, G.player.pos.z - at.z);
    if (metres < 18) songs.blueTit((1 - metres / 18) ** 2 * 0.9);
  }
  return smooth(0, 0.15, into) * (1 - smooth(1.1, 1.4, into));
}

/** how high over the ground a swallow hawks, over the highest roof (m) */
const HAWKS = 9.2;
/** The `n`th swallow at `t`: round over the square, the river and the farm in long loops. */
function hawking(n: number, t: number, into: Point): Point {
  const a = t * 0.29 + n * 1.9, b = t * 0.217 + n * 2.7;
  into.x = -10 + 21 * Math.sin(a) + 9 * Math.sin(b * 2.3 + n);
  into.z = -1 + 19 * Math.sin(b + 0.8) + 8 * Math.cos(a * 1.9 + n * 0.7);
  into.y = HAWKS + 1.7 * Math.sin(t * 0.53 + n * 1.3) + 1.1 * Math.sin(t * 0.91 + n);
  return into;
}
function hawk(k: number, n: number, t: number): void {
  const p = hawking(n, t - 0.06, BEFORE), q = hawking(n, t + 0.06, AFTER), dx = q.x - p.x, dz = q.z - p.z, flat = Math.hypot(dx, dz), facing = Math.atan2(dx, dz), climb = Math.atan2(q.y - p.y, flat);
  const o = hawking(n, t + 0.4, HERE), turn = wrap(Math.atan2(o.x - q.x, o.z - q.z) - facing), at = hawking(n, t, HERE), burst = smooth(-0.15, 0.25, Math.sin(t * 1.7 + n * 2.1));
  lay(k, at, facing, -climb, Math.max(-1.1, Math.min(1.1, -turn * 1.9)), 1, t * 7 * TAU, 0.08 + 0.62 * burst, 0, 0, 0.35 + 0.5 * Math.min(1, Math.abs(turn) * 2), 'swallow', 0, 1);
}

shareLife('b', {
  count: () => flown.length,
  changed(k) { const b = flown[k], is = b.told !== b.flights; b.told = b.flights; return is; },
  said(k) { const b = flown[k]; return [b.to, villageClock() - b.left, b.from.x, b.from.y, b.from.z, b.flights]; },
  hear(k, [to, ago, x, y, z, flights]) {
    const b = flown[k];
    if (!b.places[to] || flights === undefined || Math.hypot(x, z) > 90 || Math.abs(y) > 40) return;
    // (told again as it stands: nothing new)
    if (b.flights === flights && b.to === to) return;
    b.flights = flights;
    b.from = { x, y, z };
    b.to = to;
    b.left = villageClock() - ago;
    b.until = b.left + lasts(b) + 20;
  },
});

let asked = false;
/** The birds queued to be made behind the lobby, once. */
export function queueBirds(): void {
  if (asked) return;
  asked = true;
  buildLater('village birds', made(), () => undefined);
}
function* made(): Generator<void, void, undefined> {
  const kinds: BirdKind[] = [...FLOCKS.flatMap(({ kind, n }) => new Array<BirdKind>(n).fill(kind)), ...new Array<BirdKind>(SWALLOWS).fill('swallow')];
  const geometry = yield* birdsGeometry(kinds);
  yield;
  const own: Bird[] = [], t = villageClock();
  for (const flock of FLOCKS) for (let n = 0; n < flock.n; n++) {
    const about = (place: BirdPlace, k: number): Point => {
      // (on a ridge each has its own bit of it, on the ground its own bit of the ground)
      const a = n * 2.1 + k, r = place.up ? 0 : n * 0.55, on = place.up ? (n - (flock.n - 1) / 2) * 0.34 : 0, at = { ...place, x: place.x + Math.sin(a) * r + on, z: place.z + Math.cos(a) * r };
      return { x: at.x, y: topAt(at), z: at.z };
    };
    const places = [flock.feeds, flock.also, ...flock.perches].map(about), seed = own.length * 3.7 + 1.3;
    own.push({ flock, kind: flock.kind, n, seed, places, from: places[0], to: 0, left: -99, until: t + 25 + rng() * 70, told: 0, flights: 0, sang: -1, facing: seed });
    yield;
  }
  rows = new Float32Array(kinds.length * 16);
  flown.push(...own);
  const mesh = new Mesh(geometry, rustLook(seeThrough(new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.8, side: DoubleSide }), 'prop'), birdsLook(rows)));
  mesh.name = 'birds';
  mesh.receiveShadow = true;
  // (its shader sets them about the village: never left out by where they're made, `world/doorways.ts`)
  mesh.frustumCulled = false;
  mesh.userData.noMerge = mesh.userData.noBake = true;
  step(0);
  roamers.node?.add(mesh);
}

function step(dt: number): void {
  const t = villageClock();
  if (dt && leadsVillage()) thinks(t, heroes(dt));
  flown.forEach((b, k) => show(b, k, t, dt));
  for (let n = 0; n < SWALLOWS; n++) hawk(flown.length + n, n, t);
}

/** The birds' frame, while the village shows (game/villageAnimals.ts tells the party of them with the animals). */
export function updateBirds(dt: number): void {
  if (G.mode !== 'menu' || G.arena.room || !flown.length) return;
  step(dt);
}

/** Each bird as it is now (a harness's). */
export const birdsNow = (): readonly Readonly<{ kind: BirdKind; to: number; flights: number }>[] => flown;
