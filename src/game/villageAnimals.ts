// The village's animals going about (data/villageAnimals.ts says which and where, world/animals.ts makes them): each
// wanders the ground it keeps to a straight clear way at a time, stops to feed, sit or look about, goes down to the
// river to drink, and takes a hero as its kind does: it stays as it is till he'd tread on it, and comes up to one who
// stands a while: the dog wags and runs rings round him, a cat rubs by his legs, hens peck about his feet; the rabbit is off to its burrow and out again
// once he's gone. A party sees
// the same (net/villageLink.ts): the game that leads has the thoughts (`thinks`), and every game goes the ways it's told
// (`goes`); they step clear on their own paths.
import { offStreetView, streetActor } from '../world/streetActors';
import { type Material, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { mulberry } from '../util';
import type { Player } from '../entities/player';
import { heroesOutdoors, leadsVillage, shareLife, tellVillage, villageClock } from '../net/villageLink';
import { ANIMALS, BOOTS, BURROW, burrowed, burrowFloor, DRINKS, HABITS, SCULPTED, type Animal, type Habits, type Rest } from '../data/villageAnimals';
import { Eased, glance, Manner, SETS_OFF, SLOWS, TROTS_OFF, TURNS } from '../world/beasts/manner';
import { beastSkins, creature, type Creature, type Pose } from '../world/animals';
import { skinsAhead } from '../world/beasts/skinsAhead';
import type { Skin } from '../world/beasts/quadruped';
import { coatMaterial } from '../world/beasts/coat';
import { herdCoats } from '../world/beasts/herdCoat';
import { onTheMove } from '../world/behindWalls';
import { roamers } from '../world/places/oddments';
import { inRiver } from '../world/villageLand';
import { farCopySteps, seeFarCopies } from '../world/farCopies';
import { insidePalisade } from '../world/villagePlan';
import { lineClear } from '../world/navigation';
import { resolveWorld } from '../world/collision';
import { calling, CLAPS, CROW } from '../world/beasts/scuffle';
import { call, outdoors } from '../core/sounds/villageLife';
import { TOWERS } from '../data/watchtowers';
import { VISTAS } from '../data/vistas';
import { MILL } from '../data/windmill';
import { nearestOfRiver } from '../world/river/water';
import { roosters } from '../core/sounds/rooster';
import { buildLater } from './behind';
import { forgetFlocks, setOut, updateFlocks } from './farFlock';
import { familiar, frighten, petId, wary } from './petTrust';
import { PET_PAUSE, PET_RANGE, fetchPose, petFrame, visitingHero } from './petVisits';
import { invitation, MEET, settled, stroke } from '../world/dogGreeting';
import { Scuffle } from './roosterScuffle';
import { footing } from '../world/footing';
import { groundHeight } from '../world/ground';
import { ripple } from '../world/river/water';
import { particles, col } from '../fx/particles';

/** What an animal is about: its own day, stepping out of a hero's way, coming up to one, playing round him, rubbing by
 *  his legs, on its way to the river, drinking, on its way back; the rabbit's: off to its burrow, in it, and looking out. */
const BOUTS = ['day', 'aside', 'come', 'play', 'rub', 'out', 'drink', 'home', 'bolt', 'hid', 'peek', 'visit', 'follow', 'neighbour'] as const;
type Bout = typeof BOUTS[number];
const RESTS: readonly Rest[] = ['drink', 'feed', 'lie', 'look', 'sit', 'stretch', 'wash'];
type Spot = [number, number];
/** how it goes: at a walk, a trot where its kind has one and it has some way to go, or as fast as it can */
type Pace = 0 | 1 | 2;

/** An animal about the village: where it is, the ways it's on and what it does there and until when. */
export interface Roaming {
  animal: Animal; habits: Habits; beast: Creature; pose: Pose; x: number; z: number; facing: number; speed: number;
  /** where it's going, the nearest first (none: it's stopped), how, and the way it turns to once there */
  way: Spot[]; pace: Pace; faces: number | null; does: Rest; until: number; bout: Bout; trots: boolean;
  /** it came up to a hero and has had its fill of him, till he has been gone from it */
  met: boolean;
  /** how often it's still to go round him or by him; when it's next thirsty, and when it next looks
   *  for a way to him (s) */
  rounds: number; thirsts: number; asks: number;
  manner: Manner; turning: Eased; pressing: Eased; tips: Eased;
  /** when a rooster next crows (s, the village's clock) */
  crows: number; crowed: number; called: boolean;
  /** how often its mind has changed, and at which of them the party was last told */
  minds: number; told: number;
  /** how far it's behind where the party's leading game has it on this way (m, less than 0 ahead): made up as it goes */
  lag: number;
}
const roaming: Roaming[] = [];
const rng = mulberry(77);
/** how far off an animal is still walked on (m): past it, it waits where it is */
const SEEN = 55;
/** how far clear of what stands it keeps past its body (m), and the ways tried for each walk */
const KEEPS = 0.12, TRIES = 14;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Whether a body of `r` walks straight from (x, z) to (tx, tz) on open ground: past what stands, no wall in its way,
 *  and not into the river (`wet`: down to its edge, on a way of its own to drink). */
function openWay(x: number, z: number, tx: number, tz: number, r: number, wet = false): boolean {
  if (!insidePalisade(tx, tz, r + 0.6) || !lineClear(x, z, tx, tz, r + KEEPS)) return false;
  const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.5);
  for (let k = 1; k <= steps; k++) {
    const at = { x: x + (tx - x) * k / steps, z: z + (tz - z) * k / steps }, px = at.x, pz = at.z;
    resolveWorld(at, r);
    if (Math.hypot(at.x - px, at.z - pz) > 0.02 || (!wet && inRiver(px, pz, 0.6))) return false;
  }
  return true;
}

/** The way from (x, z) to (tx, tz), straight or round one side of what stands between; none, null. */
function wayRound(x: number, z: number, tx: number, tz: number, r: number): Spot[] | null {
  if (openWay(x, z, tx, tz, r)) return [[tx, tz]];
  const dx = tx - x, dz = tz - z, far = Math.hypot(dx, dz);
  for (const out of [0.9, -0.9, 1.7, -1.7, 2.6, -2.6]) for (const on of [0.5, 0.25, 0.75]) {
    const mx = x + dx * on - dz / far * out, mz = z + dz * on + dx / far * out;
    if (openWay(x, z, mx, mz, r) && openWay(mx, mz, tx, tz, r)) return [[mx, mz], [tx, tz]];
  }
  return null;
}

/** `a` about something else: the party's told. */
function minds(a: Roaming, bout: Bout, way: Spot[], pace: Pace = 0): void {
  a.bout = bout;
  a.way = way;
  a.pace = pace;
  a.faces = null;
  a.minds++;
  a.lag = 0;
}
/** `a` stopped, doing `does` for `s` seconds, turned to `faces`. */
function stops(a: Roaming, does: Rest, s: number, faces: number | null = null): void {
  a.way = [];
  a.does = does;
  a.until = villageClock() + s;
  a.faces = faces;
  a.minds++;
}

/** Grain scattered out from Hob's hand. The leading game routes the stock as on an ordinary walk.
 * A drink, a scuffle or a visit to the hero takes precedence. */
export function feedStock(hand: Vec3, facing: number): void {
  const sx = Math.sin(facing), cz = Math.cos(facing);
  if (Math.hypot(G.player.pos.x - hand.x, G.player.pos.z - hand.z) < 14) {
    for (let k = 0; k < 14; k++) {
      const v = 1.4 + (k % 5) * 0.34, aside = Math.sin(k * 13.7) * 1.3;
      particles.glow.spawn({
        x: hand.x, y: hand.y - 0.05, z: hand.z, vx: sx * v + cz * aside, vz: cz * v - sx * aside, vy: 0.55,
        life: 0.55, size: 0.024, sizeEnd: 0.014, color: col(0xe6b34a, 0.85), colorEnd: col(0xb38136, 0.65),
        gravity: 9.8, drag: 0.4,
      });
    }
  }
  if (!leadsVillage() || heldHome) return;
  const feedX = hand.x + sx, feedZ = hand.z + cz;
  for (const [k, a] of roaming.entries()) {
    const goat = a.animal.kind === 'goat';
    if ((!goat && a.animal.kind !== 'hen') || a.bout !== 'day' || scuffle?.holds(a)) continue;
    if (Math.hypot(a.x - feedX, a.z - feedZ) > 4.6) continue;
    const side = goat ? (a.animal.coat ? 0.67 : -0.67) : (k - 1) * 0.52;
    const x = feedX + cz * side, z = feedZ - sx * side;
    if (Math.hypot(x - a.x, z - a.z) < 0.45) stops(a, 'feed', 4, facing + Math.PI);
    else if (!a.way.length || Math.hypot(a.way.at(-1)![0] - x, a.way.at(-1)![1] - z) > 0.5) {
      const path = wayRound(a.x, a.z, x, z, a.habits.body);
      if (path) minds(a, 'day', path, 1);
    }
  }
}

/** Its next walk: a clear way to somewhere on its ground, or off away from `from`; none, it stays. */
function nextWalk(a: Roaming, from: { x: number; z: number } | null): void {
  const { animal: { x, z, range }, habits: { body } } = a;
  for (let k = 0; k < TRIES; k++) {
    let tx = x + (rng() * 2 - 1) * range, tz = z + (rng() * 2 - 1) * range;
    if (from) {
      const away = Math.atan2(a.x - from.x, a.z - from.z) + (rng() - 0.5) * (0.6 + k * 0.3), far = 1.8 + rng() * 1.4;
      tx = a.x + Math.sin(away) * far;
      tz = a.z + Math.cos(away) * far;
    }
    if (Math.hypot(tx - a.x, tz - a.z) < 1 || !openWay(a.x, a.z, tx, tz, body)) continue;
    // (the rabbit goes nowhere it couldn't run home from)
    if (a.animal.kind === 'rabbit' && !wayHome(tx, tz, body)) continue;
    minds(a, from ? 'aside' : 'day', [[tx, tz]], from ? 2 : a.habits.trot && Math.hypot(tx - a.x, tz - a.z) > 2.4 ? 1 : 0);
    return;
  }
}

/** how far one that ran off walks on (m, from and to), a leg of that way at a time */
const ON = [2.6, 6.2] as const, ON_LEG = 1.15;
/** On at a walk, bending as it goes, the way it's headed: what ran off never stops dead where it's out of reach (from
 *  Kenneth: "it should continue walking, not freezing for a couple seconds after giving distance"). Whether there's
 *  anywhere to. */
function walksOn(a: Roaming, far = ON[0] + rng() * (ON[1] - ON[0])): boolean {
  const way: Spot[] = [], h = nearest(a), { body } = a.habits, bend = (rng() - 0.5) * 0.7;
  let x = a.x, z = a.z, heads = a.facing;
  for (let gone = 0; gone < far; gone += ON_LEG) {
    heads += bend + (rng() - 0.5) * 0.3;
    const side = rng() < 0.5 ? 1 : -1, off = Math.hypot(x - h.x, z - h.z), to = [0, 0.5, -0.5, 1, -1, 1.6, -1.6].map((turn): [number, number, number] =>
      [heads + turn * side, x + Math.sin(heads + turn * side) * ON_LEG, z + Math.cos(heads + turn * side) * ON_LEG])
      .find(([, tx, tz]) => (Math.hypot(tx - h.x, tz - h.z) > Math.min(off, 4)) && openWay(x, z, tx, tz, body) && (a.animal.kind !== 'rabbit' || !!wayHome(tx, tz, body)));
    if (!to) break;
    [heads, x, z] = to;
    way.push([x, z]);
  }
  if (!way.length) return false;
  minds(a, 'day', way);
  return true;
}

// --- the heroes, as the animals see them ----------------------------------------------------------------------------

/** A hero out of doors: where he is, how fast he goes (m/s, over the ground), and how long he has stood
 *  still, or been walking (s). */
interface Seen { who: Player; x: number; z: number; vx: number; vz: number; speed: number; still: number; walks: number }
const heroes = new Map<Player, Seen>();
/** how slow a hero is to be standing (m/s) */
const STILL = 0.25;
/** The heroes looked at, a partner's too: by where they are from one frame to the next, as a partner's is told. */
function lookAtHeroes(dt: number): void {
  const out = heroesOutdoors();
  for (const p of heroes.keys()) if (!out.includes(p)) heroes.delete(p);
  for (const p of out) {
    const { x, z } = p.pos, h = heroes.get(p);
    if (!h) { heroes.set(p, { who: p, x, z, vx: 0, vz: 0, speed: 0, still: 0, walks: 0 }); continue; }
    const k = Math.min(1, dt * 12), step = Math.hypot(x - h.x, z - h.z);
    // Re-entering the village or jumping to a different place cannot carry
    // a previous sprint into the new neighbourhood and frighten another pet.
    if (step > 3) {
      h.vx = h.vz = h.speed = h.walks = h.still = 0;
      h.x = x;
      h.z = z;
      continue;
    }
    h.vx += ((x - h.x) / dt - h.vx) * k;
    h.vz += ((z - h.z) / dt - h.vz) * k;
    h.x = x;
    h.z = z;
    h.speed = Math.hypot(h.vx, h.vz);
    h.still = h.speed < STILL ? h.still + dt : 0;
    h.walks = h.speed < STILL ? 0 : h.walks + dt;
  }
}
const NOBODY = { x: 1e4, z: 1e4, vx: 0, vz: 0, speed: 0, still: 0, walks: 0 } as Seen;
/** The hero nearest `a`: any of the party's. */
function nearest(a: { x: number; z: number }): Seen {
  let best = NOBODY, least = Infinity;
  for (const h of heroes.values()) {
    const d = Math.hypot(h.x - a.x, h.z - a.z);
    if (d < least) { least = d; best = h; }
  }
  return best;
}

// --- its thoughts: the leading game's alone -------------------------------------------------------------------------

/** A hero about to tread on it: how soon he would (s) and how much wider than its body his feet are (m); and how far
 *  clear of his way it steps (m past its body). From Kenneth: "they only move away when you are literally trying to
 *  physically step on them". */
const SEES = 0.52, FEET = 0.32, CLEAR = 0.85;
/** how long a hero stands before one comes up to him, and walks before one with him lets him go (s; one at
 *  his legs at once), and how far he goes
 *  before it'd come to him again (m) */
const STANDS_FOR = 2, WALKED_OFF = 1.1, LEFT_OFF = 0.12, GONE = 9;

/** A bird sees a runner sooner than a walker. Break across the verge on its own side
 * of their path. Running straight away from a boot just put the bird under the next one. */
function scatter(a: Roaming, h: Seen, rx: number, rz: number): boolean {
  const far = Math.hypot(rx, rz);
  if (far > 5.25 || h.speed < STILL) return false;
  const ux = h.vx / h.speed, uz = h.vz / h.speed, along = ux * rx + uz * rz, across = ux * rz - uz * rx;
  if (along <= 0 || far > 2.35 + Math.min(2.9, h.speed * 0.51)
      || Math.hypot(Math.max(0, along - h.speed * 0.84), across) > 2.15) return false;
  const side = Math.abs(across) < 0.12 ? (a.animal.coat ? -1 : 1) : Math.sign(across);
  const length = 2.65 + rng() * 0.85, angle = Math.atan2(ux, uz);
  // A hen facing the runner can slip out diagonally to the side she is
  // already watching. Don't make her turn all the way round on the spot.
  const facingIn = Math.cos(angle - a.facing) < -0.36;
  for (const bend of facingIn ? [1.72, 1.38, 1.97, 1.04, -1.63, 0.67] : [1.08, 1.48, 0.72, 1.85, -1.24, 0.42]) {
    if (bend < 0 && Math.abs(across) > 0.32) continue;
    const turn = angle - side * bend, x = a.x + Math.sin(turn) * length, z = a.z + Math.cos(turn) * length;
    if (roaming.some(b => b !== a && Math.hypot((b.way[0]?.[0] ?? b.x) - x, (b.way[0]?.[1] ?? b.z) - z) < 0.8)) continue;
    if (!openWay(a.x, a.z, x, z, a.habits.body)) continue;
    let safe = true;
    for (const other of heroes.values()) {
      if (other !== h && passes(a.x, a.z, x, z, other) < 0.9) { safe = false; break; }
    }
    if (!safe) continue;
    minds(a, 'aside', [[x, z]], 2);
    a.met = true;
    return true;
  }
  return false;
}

/** Whether a hero is about to tread on it, and it a step out from under his feet, to the side of his way it's on. */
function stepsAside(a: Roaming): boolean {
  if (a.bout === 'aside' && a.way.length) return true;
  const { body } = a.habits;
  for (const h of heroes.values()) {
    const bird = a.animal.kind === 'hen' || a.animal.kind === 'rooster';
    if (h.speed < 0.3 && Math.hypot(a.x - h.x, a.z - h.z) >= body + 0.2) continue;
    if (a.bout === 'rub' && h.speed < STILL) continue;
    const rx = a.x - h.x, rz = a.z - h.z, v2 = Math.max(0.01, h.speed * h.speed), when = Math.max(0, Math.min(SEES, (rx * h.vx + rz * h.vz) / v2));
    if (bird && scatter(a, h, rx, rz)) return true;
    if (bird && when > 0 && Math.hypot(rx, rz) < 2.9 && Math.hypot(rx - h.vx * when, rz - h.vz * when) < 1.85) {
      nextWalk(a, h);
      if (a.bout === 'aside') { a.met = true; return true; }
    }
    if (h.speed < 0.3) {
      nextWalk(a, h);
      if (a.bout === 'aside') return true;
      continue;
    }
    if (Math.hypot(rx - h.vx * when, rz - h.vz * when) > body + FEET) continue;
    // (`off`: how far off the line of his way it is, on its own side of it)
    const ux = h.vx / h.speed, uz = h.vz / h.speed, across = -uz * rx + ux * rz, side = across >= 0 ? 1 : -1, off = Math.abs(across), by = Math.max(0.12, body + CLEAR - off);
    for (const [s, on, far] of [[side, 0, by], [side, 0.5, by], [side, -0.4, by], [-side, 0.2, body + CLEAR + off], [0, 1, body + 0.5]]) {
      const tx = a.x + (-uz * s + ux * on) * far, tz = a.z + (ux * s + uz * on) * far;
      if (!openWay(a.x, a.z, tx, tz, body, a.bout === 'drink' || a.bout === 'out')) continue;
      // (with him, it stays so: up to him again once he stands)
      if (a.bout === 'come' || a.bout === 'play' || a.bout === 'rub') a.met = false;
      minds(a, 'aside', [[tx, tz]], 2);
      return true;
    }
  }
  return false;
}

/** It goes up to a hero who stands, stopping a little short of him, on its own side of him or nearly: whether there's a way. */
function comesTo(a: Roaming, h: Seen): boolean {
  const { by, body } = a.habits, from = Math.atan2(a.x - h.x, a.z - h.z);
  for (const round of [0, 0.7, -0.7, 1.5, -1.5]) {
    const way = wayRound(a.x, a.z, h.x + Math.sin(from + round) * by, h.z + Math.cos(from + round) * by, body);
    if (!way) continue;
    a.met = true;
    a.rounds = a.animal.kind === 'dog' || a.animal.kind === 'cat' ? 3 : 1;
    minds(a, 'come', way, a.habits.trot ? 1 : 0);
    return true;
  }
  return false;
}

/** Rings run round a hero, a dog's: one way or the other, wide and narrow, and down in a bow at the end of it. */
function playsRound(a: Roaming, h: Seen): boolean {
  const from = Math.atan2(a.x - h.x, a.z - h.z), side = rng() < 0.5 ? 1 : -1, way: Spot[] = [], body = a.habits.body;
  let x = a.x, z = a.z;
  for (let k = 1; k <= 11; k++) {
    const turn = from + side * k * 0.68, r = 1.35 + 0.5 * Math.sin(k * 1.3 + from), tx = h.x + Math.sin(turn) * r, tz = h.z + Math.cos(turn) * r;
    if (!openWay(x, z, tx, tz, body)) break;
    way.push([tx, tz]);
    x = tx;
    z = tz;
  }
  if (way.length < 3) return false;
  minds(a, 'play', way, 2);
  return true;
}

/** how far a cat's middle goes from the leather it rubs on (m: half of it across, its fur pressed a little), how far
 *  round his feet it goes (rad: right round, or by one leg alone) and at how many places on the way it's told */
const FLANK = 0.07, BENDS = 0.05, ROUND = [4.6, 2.2] as const, TURN = 0.3;
const _leg = new Vec3();
/** Where hero `p`'s boots are on the ground, heel, ball and toe and his shin over them, each round and as wide as his
 *  own (`BOOTS`), and the way they point (rad). */
function bootsOf(p: Player): { boots: { x: number; z: number; r: number }[]; ahead: number } {
  const { shin, foot } = BOOTS[p.cls.id] ?? BOOTS.ranger, j = p.model.joints;
  if (!j) return { boots: [-0.13, 0.13].map((x) => ({ x: p.pos.x + x, z: p.pos.z, r: foot * 1.6 })), ahead: 0 };
  const boots = ([[j.kneeL, j.ankleL], [j.kneeR, j.ankleR]] as const).flatMap(([knee, ankle]) => [
    ...[[-0.02, 0.94], [0.12, 1], [0.185, 0.75]].map(([z, wide]) => { const { x, z: on } = ankle.localToWorld(_leg.set(0, 0, z)); return { x, z: on, r: foot * wide }; }),
    (({ x, z }) => ({ x, z, r: shin }))(ankle.getWorldPosition(_leg).lerp(knee.getWorldPosition(new Vec3()), 0.32)),
  ]);
  const toes = [boots[2], boots[6]], heels = [boots[0], boots[4]];
  return { boots, ahead: Math.atan2(toes[0].x + toes[1].x - heels[0].x - heels[1].x, toes[0].z + toes[1].z - heels[0].z - heels[1].z) };
}
/** By his legs, its cheek and then its flank along his boots, and round behind him and back by the other: a cat's. From
 *  Kenneth: "it needs to come closer to feet, it's not touching them". */
function rubsBy(a: Roaming, h: Seen): boolean {
  const { boots, ahead } = bootsOf(h.who), mx = boots.reduce((sum, b) => sum + b.x, 0) / boots.length, mz = boots.reduce((sum, b) => sum + b.z, 0) / boots.length;
  // (the line drawn round both his feet, `FLANK` off them and a hand wider before his toes and behind his heels, where it
  // bends round: its place on the side facing `turn`)
  const by = (turn: number): Spot => {
    const ux = Math.sin(turn), uz = Math.cos(turn), out = (b: typeof boots[number]): number => b.x * ux + b.z * uz + b.r, on = boots.reduce((u, b) => (out(b) > out(u) ? b : u));
    const off = on.r + FLANK + BENDS * Math.cos(turn - ahead) ** 2;
    return [on.x + ux * off, on.z + uz * off];
  };
  const from = Math.atan2(a.x - mx, a.z - mz), far = Math.hypot(a.x - mx, a.z - mz), side = rng() < 0.5 ? 1 : -1;
  for (const [s, round] of [[side, ROUND[0]], [-side, ROUND[0]], [side, ROUND[1]], [-side, ROUND[1]]]) {
    // (onto that line where it runs on the way it comes)
    const starts = from + s * Math.acos(Math.min(0.95, 0.27 / far)), way: Spot[] = [];
    for (let turn = 0; turn <= round; turn += TURN) way.push(by(starts + s * turn));
    const [x, z] = way[way.length - 1], [px, pz] = way[way.length - 2], on = 0.34 / Math.hypot(x - px, z - pz);
    way.push([x + (x - px) * on, z + (z - pz) * on]);
    let last: Spot = [a.x, a.z];
    const clear = way.every((to) => { const open = openWay(last[0], last[1], to[0], to[1], 0.06); last = to; return open; });
    if (clear) { minds(a, 'rub', way); return true; }
  }
  return false;
}

/** Whether it's off to the river, or back from it: the legs of its way still to go, those before it stepped aside left out. */
function takesTrip(a: Roaming, out: boolean): boolean {
  const trip = DRINKS[roaming.indexOf(a)], { body } = a.habits;
  if (!trip) return false;
  const all = (out ? [...trip.way] : [...trip.way].reverse()) as Spot[];
  // (on by the furthest of them there's a straight way to)
  for (let k = all.length - 1; k >= 0; k--) {
    if (!openWay(a.x, a.z, all[k][0], all[k][1], body, true)) continue;
    let clear = true;
    for (let j = k; clear && j + 1 < all.length; j++) clear = openWay(all[j][0], all[j][1], all[j + 1][0], all[j + 1][1], body, true);
    if (!clear) return false;
    minds(a, out ? 'out' : 'home', all.slice(k), a.habits.trot ? 1 : 0);
    return true;
  }
  return false;
}
/** how long from one drink to the next (s, from and to) */
const THIRST = [70, 190] as const;
const thirst = (): number => THIRST[0] + rng() * (THIRST[1] - THIRST[0]);
/** Whether it's a way off the ground it keeps to. */
const strayed = (a: Roaming): boolean => Math.hypot(a.x - a.animal.x, a.z - a.animal.z) > a.animal.range * 1.5 + 1.5;

// --- the rabbit's ---

/** how far out of its burrow's middle it hides, looks out from, and is out of it (m) */
const IN = 0.02, LOOKS = 0.8, OUT = 1.2;
/** The way home from (x, z), in at the burrow's mouth; none, null. */
function wayHome(x: number, z: number, body: number): Spot[] | null {
  const [mx, mz] = burrowed(OUT), way = wayRound(x, z, mx, mz, body);
  return way && [...way, burrowed(IN)];
}
/** How near `h` the way from (fx, fz) to (x, z) goes (m). */
function passes(fx: number, fz: number, x: number, z: number, h: { x: number; z: number }): number {
  const dx = x - fx, dz = z - fz, on = Math.max(0, Math.min(1, ((h.x - fx) * dx + (h.z - fz) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(h.x - fx - dx * on, h.z - fz - dz * on);
}
/** Whether a hero is within `r` of its burrow's mouth. */
const byBurrow = (r: number): boolean => { const [x, z] = burrowed(OUT); return [...heroes.values()].some((h) => Math.hypot(h.x - x, h.z - z) < r); };

/** The rabbit about its day: cropping the clearing till somebody comes, then home as fast as it goes; it lies low there,
 *  has a look out, and comes back to its grass. */
function shies(a: Roaming, t: number): void {
  const [moving, stood] = BURROW.shy, [from, to] = BURROW.hides;
  // A quiet observer mustn't hide a second player's approach.
  let h = NOBODY, away = Infinity;
  for (const hero of heroes.values()) {
    const d = Math.hypot(hero.x - a.x, hero.z - a.z);
    if (d < away && d < (hero.speed > 0.6 ? moving : stood)) { h = hero; away = d; }
  }
  const scared = h !== NOBODY;
  if (a.bout === 'bolt') {
    if (a.way.length) return;
    a.bout = 'hid';
    stops(a, 'look', from + rng() * (to - from), BURROW.faces);
  } else if (a.bout === 'hid') {
    if (t < a.until) return;
    if (byBurrow(BURROW.keeps)) a.until = t + 2.5;
    else minds(a, 'peek', [burrowed(LOOKS)]);
  } else if (a.bout === 'peek') {
    if (byBurrow(BURROW.keeps * 0.85)) minds(a, 'bolt', [burrowed(IN)], 2);
    else if (a.way.length) return;
    else if (a.faces === null) stops(a, 'look', 1 + rng() * 1.4, BURROW.faces);
    else if (t >= a.until) minds(a, 'day', [burrowed(OUT + 0.5)]);
  } else if (scared || a.bout === 'aside') {
    // (off from him a way, and home only as he keeps after it)
    if (a.bout === 'aside' && a.way.length && away > BURROW.pressed) return;
    const home = away < BURROW.pressed || a.bout === 'aside' ? wayHome(a.x, a.z, a.habits.body) : null;
    // (never by him: round the other way first)
    const way = home?.every(([x, z], k) => {
      const [fx, fz] = k ? home[k - 1] : [a.x, a.z];
      for (const observer of heroes.values()) if (passes(fx, fz, x, z, observer) <= 1.3) return false;
      return true;
    }) ? home : null;
    if (way && scared) minds(a, 'bolt', way, 2);
    else if (scared && (!a.way.length || a.pace !== 2)) nextWalk(a, h);
  } else if (!a.way.length && t >= a.until) {
    nextWalk(a, null);
    if (!a.way.length) a.until = t + 2;
  }
}

const routes = {
  open: openWay,
  walk(a: Roaming, goal: Spot, run: boolean) {
    const to = a.way.at(-1);
    if (a.bout === 'visit' && to && Math.hypot(to[0] - goal[0], to[1] - goal[1]) < 0.01) return;
    minds(a, 'visit', [goal], run ? 2 : 1);
  },
  wait(a: Roaming, p: Player, face?: number) {
    const yaw = face ?? Math.atan2(p.pos.x - a.x, p.pos.z - a.z);
    if (a.bout === 'visit' && !a.way.length && a.faces !== null) { a.faces = yaw; return; }
    minds(a, 'visit', []);
    stops(a, 'look', 1, yaw);
  },
  release(a: Roaming) {
    if (a.bout !== 'visit') return;
    a.met = false;
    minds(a, 'day', []);
    // Stay close through the camera's return so there's time to offer another game.
    stops(a, 'look', 6);
  },
};

/** Walking past is fine. A foot coming straight at its body, not a pet walking up to still boots, scares it. */
function threatened(a: Roaming, h: Seen): boolean {
  if (h.speed < 0.85 || h.walks < 0.065 || a.bout === 'rub') return false;
  const dx = a.x - h.x, dz = a.z - h.z;
  const on = (dx * h.vx + dz * h.vz) / h.speed;
  const across = Math.abs(dx * h.vz - dz * h.vx) / h.speed;
  return on > 0 && on < a.habits.body + 0.1 + SEES * h.speed && across < a.habits.body * 0.94;
}

// Greeting retries must not delay following a friend who has just started moving.
const trailAt = new WeakMap<Roaming, number>();

/** A familiar cat trails a moving friend on short clear legs. No path into a room or across the river. */
function follows(a: Roaming, h: Seen, away: number, t: number): boolean {
  if (a.animal.kind !== 'cat' || h.walks < 0.22 || away < 1.6 || away > 8 || !familiar(h.who, a.animal)) return false;
  if (t < (trailAt.get(a) ?? 0)) return a.bout === 'follow';
  trailAt.set(a, t + 0.48);
  const x = h.x - h.vx / h.speed * 1.12, z = h.z - h.vz / h.speed * 1.12;
  const path = wayRound(a.x, a.z, x, z, a.habits.body);
  if (!path || passes(a.x, a.z, ...path[0], h) < 0.6) return false;
  a.met = false;
  minds(a, 'follow', path, 2);
  return true;
}

// Only the leader picks a path. An unavailable dog is never summoned
// across the map and a player walking into the gap breaks off the visit.
function toNeighbour(a: Roaming, t: number) {
  const busy = !invitation.who || [...heroes.values()].some(h =>
    Math.hypot(h.x - MEET.x, h.z - MEET.z) < 0.81 || threatened(a, h));
  if (a.bout === 'neighbour') {
    if (busy || invitation.time >= 7.31) {
      minds(a, 'day', []);
      stops(a, 'look', 1.4);
      a.asks = t + 2.5;
      return false;
    }
    if (!a.way.length && a.does !== 'sit' && Math.cos(a.facing - MEET.yaw) > 0.99 && a.speed < 0.1)
      stops(a, 'sit', 10, MEET.yaw);
    return true;
  }
  if (busy || invitation.time > -2.5 || t < a.asks || a.bout !== 'day') return false;
  // A resident mustn't take the dog away between a player's stroke and treat.
  // Consider guests too, but leave an existing visit on the lane uninterrupted.
  for (const h of heroes.values()) {
    if (h.still >= PET_PAUSE && Math.hypot(h.x - a.x, h.z - a.z) <= PET_RANGE
        && !wary(h.who, a.animal) && openWay(a.x, a.z, h.x, h.z, 0.08)) return false;
  }
  const gap = Math.hypot(a.x - MEET.x, a.z - MEET.z);
  if (gap > 11.5) return false;
  const path = wayRound(a.x, a.z, MEET.x, MEET.z, a.habits.body);
  if (!path) { a.asks = t + 1; return false; }
  minds(a, 'neighbour', path, 1);
  a.does = 'look';
  a.faces = MEET.yaw;
  return true;
}

function thinks(a: Roaming, t: number): void {
  if (a.animal.kind === 'rabbit') { shies(a, t); return; }
  const { animal: { kind } } = a, h = nearest(a), away = Math.hypot(h.x - a.x, h.z - a.z);
  const pet = !!petId(a.animal);
  if (pet) {
    if (visitingHero(a)) return;
    routes.release(a);
    if (away < 4 && wary(h.who, a.animal)) {
      if (a.bout !== 'aside' && t >= a.asks) {
        a.asks = t + 0.7;
        a.met = false;
        nextWalk(a, h);
      }
      return;
    }
    if (follows(a, h, away, t)) return;
    if (kind === 'dog' && (invitation.who || a.bout === 'neighbour') && toNeighbour(a, t)) return;
    if (a.bout === 'follow' && (!a.way.length || away > 8 || away < 1.4 || h.still > 0.3)) {
      minds(a, 'day', []);
      stops(a, 'look', 1);
    }
    if ((a.bout === 'come' || a.bout === 'rub' || a.bout === 'play')
        && (h === NOBODY || !familiar(h.who, a.animal) || wary(h.who, a.animal))) {
      minds(a, 'day', []);
      stops(a, 'look', 1);
    }
    // Let a stranger wait still for the invitation without bringing a pet to their feet.
    if (a.bout === 'day' && away <= PET_RANGE && h.still >= PET_PAUSE && !familiar(h.who, a.animal)
        && openWay(a.x, a.z, h.x, h.z, 0.08)) {
      if (a.way.length || a.faces === null || t > a.until) stops(a, 'look', 4, Math.atan2(h.x - a.x, h.z - a.z));
      return;
    }
    if (kind === 'dog' && away < 1.06 && a.way.length && a.bout !== 'aside') {
      const [x, z] = a.way[0];
      if ((x - a.x) * (h.x - a.x) + (z - a.z) * (h.z - a.z) > 0) {
        if (a.bout !== 'come') a.bout = 'day';
        stops(a, 'look', 1.4, Math.atan2(h.x - a.x, h.z - a.z));
      }
    }
  }
  if (away > GONE) a.met = false;
  if (stepsAside(a)) return;
  const his = a.bout === 'come' || a.bout === 'play' || a.bout === 'rub';
  // (he's walked off, no mere step or two: it's had its fun)
  if (his && (h.walks > (a.bout === 'rub' ? LEFT_OFF : WALKED_OFF) || (away > 4 && !(pet && a.bout === 'come' && a.way.length)))) {
    if (a.bout === 'rub') a.met = false;
    stops(a, 'look', 0.4 + rng() * 0.7);
    a.bout = 'day';
    return;
  }
  if (a.way.length) {
    // (and one that's only about its day breaks off for him)
    if (a.bout === 'day') comes(a, h, away);
    return;
  }
  if (his) { withHim(a, h, t); return; }
  if (a.bout === 'out') { stops(a, 'drink', 5 + rng() * 4, DRINKS[roaming.indexOf(a)]!.faces); a.bout = 'drink'; return; }
  if (a.bout === 'day' && comes(a, h, away)) return;
  if (t < a.until) return;
  if (a.bout === 'drink' || strayed(a)) {
    a.thirsts = t + thirst();
    if (!takesTrip(a, false)) nextWalk(a, null);
  } else if (t > a.thirsts && kind !== 'rooster') {
    a.thirsts = t + thirst();
    takesTrip(a, true);
  } else if (!(ofHerd(a) && a.does === 'feed' && rng() < 0.7 && cropsOn(a))) nextWalk(a, null);
  if (!a.way.length) a.until = t + 2;
}
function comes(a: Roaming, h: Seen, away: number): boolean {
  const { comes: within, by } = a.habits;
  if (a.met || !within || h.still < STANDS_FOR || away > within || away < by + 0.15 || villageClock() < a.asks) return false;
  if (petId(a.animal) && (!familiar(h.who, a.animal) || wary(h.who, a.animal))) return false;
  a.asks = villageClock() + 1.5;
  return comesTo(a, h);
}

/** Up beside a hero and stopped: what its kind does with him next. */
function withHim(a: Roaming, h: Seen, t: number): void {
  const { kind } = a.animal, faces = Math.atan2(h.x - a.x, h.z - a.z);
  if (a.bout !== 'come') {
    // (its round run: a bow before him from the dog, the cat sat by him)
    a.bout = 'come';
    if (kind === 'dog') stops(a, 'stretch', 1.3, faces);
    else stops(a, 'sit', 3 + rng() * 3, faces);
    return;
  }
  if (a.faces === null) { stops(a, kind === 'dog' || kind === 'cat' ? (a.rounds > 1 ? 'look' : 'sit') : kind === 'goat' ? 'look' : 'feed', kind === 'hen' ? 5 + rng() * 5 : 1.6 + rng() * 1.6, kind === 'hen' ? a.facing : faces); return; }
  if (t < a.until) return;
  if (a.rounds-- > 0 && (kind === 'dog' ? playsRound(a, h) : kind === 'cat' && rubsBy(a, h))) return;
  // (had its fill: down by him a while, and about its day)
  a.bout = 'day';
  stops(a, kind === 'dog' || kind === 'cat' ? 'lie' : 'feed', 6 + rng() * 6);
}

// --- its going: every game's ----------------------------------------------------------------------------------------

/** how long one that ran takes to fall back to its walk (s), and how near the end of its run it does (m) */
const EASES_OFF = 0.6, RUNS_OUT = 0.6;
/** how much quicker than its walk one comes up to a hero, and slower a cat goes along his legs */
const COMING = 1.6, RUBBING = 0.72;
/** How far there is still to go along `way` from (x, z) (m). */
function farLeft(x: number, z: number, way: readonly Spot[]): number {
  let left = 0;
  for (const [tx, tz] of way) { left += Math.hypot(tx - x, tz - z); x = tx; z = tz; }
  return left;
}

function goes(a: Roaming, dt: number, t: number): void {
  const { habits, pose } = a, hurries = a.pace === 2;
  // Keep the last approach waypoint. Cutting this corner sends the rabbit through the bank.
  const corner = a.bout === 'bolt' ? 0.035 : hurries ? 0.4 : a.bout === 'rub' ? 0.05 : 0.22;
  while (a.way.length > 1 && Math.hypot(a.way[0][0] - a.x, a.way[0][1] - a.z) < corner) a.way.shift();
  if (a.way.length) {
    const [tx, tz] = a.way[0], dx = tx - a.x, dz = tz - a.z, next = Math.hypot(dx, dz), rubs = a.bout === 'rub';
    // (round his legs it's bent to where it goes next, its flank kept to them)
    const [tx1, tz1] = rubs && a.way.length > 1 ? a.way[1] : a.way[0], sx = (tx + tx1) / 2, sz = (tz + tz1) / 2, turn = wrap(Math.atan2(sx - a.x, sz - a.z) - a.facing);
    const left = farLeft(a.x, a.z, a.way);
    // (up on its feet before it goes, turned onto its way before it presses on, and slowing as it gets there)
    const pivot = a.animal.kind === 'cat' || a.animal.kind === 'dog';
    const tunnel = a.bout === 'bolt' && a.way.length === 1;
    const startled = hurries && (a.animal.kind === 'hen' || a.animal.kind === 'rooster');
    const eager = a.bout === 'visit' && a.animal.kind === 'dog' && !hurries;
    const up = a.manner.up(pose) || (hurries && !pivot);
    const most = habits.turn * (startled ? 3.1 : eager ? 2 : hurries ? (pivot ? 1.4 : 2.4) : rubs ? 1.8 : 1);
    const yaw = turn * (startled ? 9.5 : hurries || eager ? 6 : rubs ? 5 : 3.2);
    a.facing += a.turning.to(up ? Math.max(-most, Math.min(most, yaw)) : 0, startled ? 0.073 : hurries || eager ? 0.1 : TURNS, dt) * dt;
    // (with some way to go it trots, and drops back to a walk before it gets there)
    a.trots = a.pace === 1 && !!habits.trot && left > (a.trots ? 0.9 : 2.4);
    const own = hurries ? habits.runs : a.trots ? Math.min(habits.trot!, habits.walk + (left - 0.9) * 1.3) : habits.walk * (a.bout === 'come' ? COMING : rubs ? RUBBING : creeps(a) ? CREEP : 1);
    // (at no one pace: each wanders by its own, the same in every game of a party's)
    const wanders = hurries ? 1 : 1 + 0.1 * Math.sin(t * 0.61 + a.animal.x) + 0.06 * Math.sin(t * 1.43 + a.animal.z);
    const desired = (tunnel ? Math.min(own, 1.65) : eager ? Math.min(1.85, own + left * 0.72) : own) * wanders;
    const pace = desired * (1 + Math.max(-0.35, Math.min(0.5, a.lag * 0.6)));
    a.lag -= (pace - desired) * Math.min(1, a.speed / Math.max(pace, 0.01)) * dt;
    const wants = up ? pace * Math.max(0, Math.cos(turn)) ** (hurries || eager ? 2 : 6) * Math.min(1, 0.1 + left * 1.9) : 0;
    a.speed = a.pressing.to(wants, startled ? 0.1 : hurries ? 0.15 : eager ? 0.2 : a.speed > own * 1.35 ? EASES_OFF : wants < a.speed ? SLOWS : a.trots ? TROTS_OFF : SETS_OFF * (a.animal.kind === 'cow' ? 2.6 : a.animal.kind === 'sheep' ? 1.8 : 1), dt);
    // Plant the paws and turn first. Residual speed must not drag them backwards.
    const go = Math.min(next, a.speed * dt * (pivot || tunnel ? Math.max(0, Math.min(1, 2 * Math.cos(turn))) : 1));
    // (never sideways: along the way it faces, nudged onto its line by the turn above)
    if (next > 1e-4) { a.x += dx / next * go; a.z += dz / next * go; }
    // (off far enough: from its run into a walk, never stopped between)
    if (hurries && leading && a.bout === 'aside' && left < RUNS_OUT) arrives(a);
    else if (left < 0.03 || (a.way.length === 1 && hurries && left < 0.1)) {
      a.way = [];
      // (its own mind for what it does there, till the game that leads says: near enough, and never stood stiff)
      if (leading) arrives(a);
    }
  } else {
    a.speed = a.pressing.to(0, 0.1, dt);
    const off = a.faces === null ? 0 : wrap(a.faces - a.facing), most = habits.turn;
    a.facing += a.turning.to(!a.manner.up(pose) || Math.abs(off) < 0.12 ? 0 : Math.max(-most, Math.min(most, off * 3)), 0.2, dt) * dt;
  }
  const still = !a.way.length;
  if (a.animal.kind === 'rooster') crows(a, still, nearest(a), t);
  show(a, { speed: still ? 0 : a.speed, turn: a.turning.is }, 0, dt);
}

/** Got to where it was going: what it does there, on its own day or out of a hero's way. */
function arrives(a: Roaming): void {
  const { habits } = a;
  if (a.bout === 'aside') {
    a.bout = 'day';
    // (out from under his feet: on with its grass or its rest, or off for a stroll)
    if (a.pace !== 2 && (a.does === 'feed' || a.does === 'lie' || a.does === 'sit')) stops(a, a.does, 2 + rng() * 5);
    else if (!walksOn(a, a.pace === 2 ? undefined : 1 + rng() * 1.6)) stops(a, 'feed', 1 + rng() * 2);
    return;
  }
  if (a.bout === 'home') a.bout = 'day';
  if (a.bout !== 'day') return;
  // (a step on through the grass, and it crops there too)
  const does = ofHerd(a) && a.does === 'feed' && rng() < 0.75 ? 'feed' : habits.rests[Math.floor(rng() * habits.rests.length)];
  stops(a, does, does === 'stretch' ? 2.6 : habits.stops[0] + rng() * (habits.stops[1] - habits.stops[0]));
}

/** how long from one crow of a rooster's to his next (s, from and to) */
const CROWS = [55, 130] as const;
/** He crows as he stands looking about, once in a while. */
function crows(a: Roaming, still: boolean, hero: Seen, t: number): void {
  const metres = Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z);
  if (leading && t >= a.crows && still && a.does === 'look' && Math.hypot(hero.x - a.x, hero.z - a.z) > 1 && a.manner.up(a.pose)) {
    a.crows = t + CROWS[0] + rng() * (CROWS[1] - CROWS[0]);
    a.crowed = t;
    a.called = false;
    a.until = Math.max(a.until, t + CLAPS + CROW + 0.4);
    a.minds++;
    roosters.wings(metres);
  }
  const into = t - a.crowed;
  if (!still || into >= CLAPS + CROW) a.called = true;
  if (into >= CLAPS && !a.called) { a.called = true; roosters.crow(metres, a.animal.coat ? 1.12 : 1); }
  Object.assign(a.pose, still ? calling(into) : { flap: 0, crow: 0 });
}

/** how often what drinks laps a ring from the water (s) */
const LAPS = 0.62;
/** `a` set down where it is, `high` off the ground, going so, and held as what it's about has it. */
function show(a: Roaming, going: import('../world/beasts/footfalls').Going, high: number, dt: number): void {
  const { habits, pose } = a, t = villageClock(), hero = nearest(a), away = Math.hypot(hero.x - a.x, hero.z - a.z);
  const still = !a.way.length, met = !!habits.greets && away < habits.greets, { kind, x: seed } = a.animal, fowl = kind === 'hen' || kind === 'rooster', drinks = still && a.does === 'drink';
  // The escape path is already shared. Use its endpoint for the occasional wing-assisted bound,
  // leaving a run-up and a grounded run-out before the bird changes course.
  if (fowl && high === 0 && !scuffle?.holds(a)) {
    const target = a.bout === 'aside' && a.pace === 2 ? a.way[0] : undefined;
    let air = 0;
    if (target && Math.sin(target[0] * 17 + target[1] * 31) > -0.3) {
      const left = Math.hypot(target[0] - a.x, target[1] - a.z);
      const u = Math.max(0, Math.min(1, (1.65 - left) / 0.94));
      air = Math.sin(Math.PI * u) ** 2 * Math.min(1, going.speed / 1.2);
      if (u === 1) air = 0;
      if (air && !pose.air) roosters.wings(Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z));
      if (air) pose.beat = u * 4;
    }
    if (air || pose.air) { pose.flap = air; if (!air) pose.beat = undefined; }
    pose.air = air;
    high += 0.26 * air;
  }
  pose.going = going;
  // (a hen pecks: down and up again and again; what grazes keeps its head down; one that drinks laps, a hen tips her head
  // back to let it down)
  const pecks = drinks ? Math.max(0, Math.sin(t * 1.9 + seed)) ** 0.5
    : Math.max(0, Math.sin(t * 5.2 + seed)) ** 0.6 * (Math.sin(t * 0.9 + a.animal.z) > -0.3 && (pose.t * 0.21) % 1 > 0.22 ? 1 : 0);
  const to = Math.atan2(hero.x - a.x, hero.z - a.z), looks = met && !drinks ? Math.max(-1.1, Math.min(1.1, wrap(to - a.facing))) : still ? glance(t, Math.abs(seed)) : fowl ? 0 : glance(t, Math.abs(seed)) * 0.3;
  // (by his leg, leant on it: to whichever side of it he is)
  const rubs = a.bout === 'rub' && !still && away < 0.6 ? -Math.sign(Math.sin(to - a.facing)) * Math.max(0, 1 - Math.abs(Math.cos(to - a.facing)) * 0.8) : 0;
  const greeting = a.bout === 'neighbour';
  const his = a.bout === 'come' || a.bout === 'play' || a.bout === 'visit' || greeting;
  if (greeting) {
    invitation.dog = a;
    if (invitation.who && invitation.contact > 0 && settled(a)) {
      const pat = stroke(invitation.time);
      pat.touch *= invitation.contact;
      pose.stroke = invitation.stroke = pat;
    }
  }
  a.manner.ease(pose, {
    does: !still ? null : a.does === 'feed' && met && kind !== 'goat' && !fowl ? 'look' : a.does, look: rubs || greeting ? 0 : looks,
    wag: kind === 'dog' ? (his ? 16 : met ? 13 : 3) : 1.6, pecks: fowl ? pecks : drinks ? 0.93 + 0.07 * Math.sin(t * 13) : undefined, rubs,
    herd: ofHerd(a) ? { creeps: creeps(a), chews: still && !met && (a.does === 'lie' || (a.does === 'look' && Math.sin(t * 0.13 + seed) > 0)), harks: met || (still && a.does === 'look') } : undefined,
  }, !a.beast.steps.resting, dt);
  pose.t = t + a.animal.x;
  const { root } = a.beast, sx = Math.sin(a.facing), cz = Math.cos(a.facing), reach = habits.body * 0.9;
  if (kind === 'rabbit') {
    const dx = a.x - BURROW.x, dz = a.z - BURROW.z, sn = Math.sin(BURROW.faces), cs = Math.cos(BURROW.faces);
    const out = dx * sn + dz * cs, side = Math.abs(dx * cs - dz * sn);
    const track = out > -0.25 ? Math.max(0, Math.min(1, (0.43 - side) / 0.24)) : 0;
    high += track * burrowFloor(out);
    const tuck = Math.min(1, Math.max(0, (1.52 - out) / 0.62)) * track;
    pose.tuck = tuck * tuck * (3 - 2 * tuck);
  }
  // (laid to the slope it stands on: on the river's bank its fore feet hung in the air)
  const slope = Math.atan2(groundHeight(a.x - sx * reach, a.z - cz * reach) - groundHeight(a.x + sx * reach, a.z + cz * reach), reach * 2);
  root.position.set(a.x, high + footing(a.x, a.z), a.z);
  root.rotation.set(a.tips.to(Math.max(-0.4, Math.min(0.4, slope)), 0.25, dt), a.facing, 0, 'YXZ');
  // (in its burrow's dark, out of sight)
  if (kind === 'rabbit') root.visible = !(a.bout === 'hid' && still);
  // Sample distant skinning at a lower cadence. A local interaction, fetch
  // or a closer camera always gets the current pose on this frame.
  const distance = G.camera.position.distanceTo(root.position);
  const listener = Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z);
  const rate = offStreetView(root) ? 6 : distance > 32 ? 9 : distance > 17 ? 18 : 0;
  if (!fetchPose(a, pose) && (!rate || dt <= 0 || dt > 0.1 || listener < 10
    || Math.floor(pose.t * rate) !== Math.floor((pose.t - dt) * rate))) a.beast.pose(pose);
  const period = fowl ? 8 : kind === 'dog' ? 16 : 21;
  const startled = a.pace === 2 && !still;
  if (dt > 0 && dt < 0.25 && listener < 16 && root.visible && !pose.crow && !scuffle?.holds(a)) {
    const first = startled && !running.has(a);
    if (first || (kind !== 'rabbit' && still && !pose.lie && Math.floor(t / period + seed * 0.37) !== Math.floor((t - dt) / period + seed * 0.37))) call(kind, listener);
  }
  if (startled) running.add(a); else running.delete(a);
  if (drinks && pose.feed > 0.6 && Math.floor(t / LAPS + seed) !== Math.floor((t - dt) / LAPS + seed)) {
    const muzzle = habits.body * 1.5 + 0.1;
    ripple(a.x + sx * muzzle, a.z + cz * muzzle, 0.2);
  }
}

// --- the party's: what's told of each, and one heard --------------------------------------------------------------------

/** how far off where it's told a copy may be and walk on from (m): further, it's put there */
const ASTRAY = 3.5;
shareLife('a', {
  count: () => roaming.length,
  changed(k) { const a = roaming[k], is = a.minds !== a.told; a.told = a.minds; return is; },
  said(k) {
    const a = roaming[k], t = villageClock();
    return [a.x, a.z, wrap(a.facing), BOUTS.indexOf(a.bout), a.pace, RESTS.indexOf(a.does), Math.max(0, a.until - t), a.faces ?? 9, Math.min(99, t - a.crowed), ...a.way.flat()];
  },
  hear(k, [x, z, facing, bout, pace, does, left, faces, crowed, ...way]) {
    const a = roaming[k], t = villageClock(), off = Math.hypot(x - a.x, z - a.z);
    if (!BOUTS[bout] || !RESTS[does] || !(pace === 0 || pace === 1 || pace === 2) || way.length % 2 || Math.hypot(x, z) > 80) return;
    a.bout = BOUTS[bout];
    a.pace = pace;
    a.does = RESTS[does];
    a.until = t + left;
    a.faces = faces > 8 ? null : faces;
    a.way = Array.from({ length: way.length / 2 }, (_, i): Spot => [way[i * 2], way[i * 2 + 1]]);
    if (off > ASTRAY) { a.x = x; a.z = z; a.facing = facing; }
    // (stopped a little short of where the other is: over to it, not slid there)
    else if (!a.way.length && off > (a.bout === 'neighbour' ? 0.041 : 0.22)) { a.way = [[x, z]]; a.faces ??= facing; }
    a.lag = a.way.length ? Math.max(-1.5, Math.min(3, farLeft(a.x, a.z, a.way) - farLeft(x, z, a.way))) : 0;
    if (crowed < 4 && t - a.crowed > 6) { a.crowed = t - crowed; a.called = false; roosters.wings(Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z)); }
  },
});
let leading = true;

let copied = false;
/** What's drawn coarser from afar queued to be made, once, after the lobby's other builds. */
export function queueFarCopies(): void {
  if (copied) return;
  copied = true;
  buildLater('far copies', farCopySteps(G.scene), () => undefined);
}

let asked = false;
/** The animals queued to be set down where they keep to behind the lobby, once: their skins the worker's (it's asked as
 *  the lobby loads), or sculpted here where it failed. */
export function queueAnimals(): void {
  if (asked) return;
  asked = true;
  void skinsAhead().then((skins) => buildLater('village animals', setDown(skins), () => {
    const [one, other] = roaming.filter(({ animal }) => animal.kind === 'rooster');
    if (other) scuffle = new Scuffle([one, other], { way: openWay, clear: clearRound, off: (a, from) => { if (leading) nextWalk(a, from); }, show }, mulberry(131));
  }));
}

/** What a kind's drawn in: a bird in the houses' grain, the rest in hair, those of a flock in one for each level. */
const coatsOf = (kind: Animal['kind'], feathers: Material): Material | readonly Material[] =>
  (kind === 'hen' || kind === 'rooster' ? feathers : kind === 'sheep' || kind === 'cow' ? herdCoats() : coatMaterial());

/** Each animal stood on its bones and set down, one a piece. */
function* setDown(ahead: Map<string, Skin> | null): Generator<void, void, undefined> {
  const skins = ahead ?? (yield* beastSkins(SCULPTED));
  const { mats } = G.arena.village, scene = roamers.node;
  for (const animal of ANIMALS) {
    const beast = creature(animal.kind, animal.coat, skins.get(`${animal.kind} ${animal.coat}`)!, coatsOf(animal.kind, mats.house.dressed)), at = { x: animal.x, z: animal.z };
    resolveWorld(at, HABITS[animal.kind].body + KEEPS);
    streetActor('animal ' + roaming.length, beast.root);
    beast.root.name = `animal ${animal.kind}`;
    scene?.add(beast.root);
    roaming.push({
      animal, habits: HABITS[animal.kind], beast, ...at, facing: rng() * 6.28, speed: 0, way: [], pace: 0, faces: null, does: 'look', until: villageClock() + rng() * 4, bout: 'day',
      trots: false, met: false, rounds: 0, asks: 0, thirsts: villageClock() + 15 + rng() * 90, minds: 0, told: -1, lag: 0, tips: new Eased(), crows: villageClock() + 12 + rng() * 40, crowed: -99, called: true, manner: new Manner(animal.kind), turning: new Eased(), pressing: new Eased(), pose: { lie: 0, round: rng(), walk: 0, feed: 0, sit: 0, look: 0, wag: 1.6, t: 0 },
    });
    yield;
  }
  // (and those that graze past the palisade)
  yield* setOut(skins, scene);
  // (never left out of a frame by where they first stood, behind a house or not)
  if (scene) onTheMove(scene);
}

/** The animals let go, to be queued afresh (a harness's: `lab village --only folkInTime`). */
export function forgetAnimals(): void {
  for (const { beast } of roaming) beast.root.removeFromParent();
  forgetFlocks();
  roaming.length = 0;
  scuffle = null;
  asked = false;
}

/** Whether nothing stands within `r` of (x, z), and no wall. */
function clearRound(x: number, z: number, r: number): boolean {
  const at = { x, z };
  resolveWorld(at, r);
  return Math.hypot(at.x - x, at.z - z) < 1e-3 && insidePalisade(x, z, r + 0.4);
}
let scuffle: Scuffle | null = null;
/** The roosters' scuffle (a harness's). */
export const scuffleNow = (): Scuffle | null => scuffle;

let heldHome = false;
/** Each animal stood where it keeps to, going nowhere, till let go (a harness's: what the village draws followed where
 *  they had wandered, a goat near the camera or not: `lab village --only sweepWithinBudgets`). */
export function holdAnimalsHome(on: boolean): void {
  heldHome = on;
  for (const a of roaming) {
    minds(a, 'day', []);
    if (!on) continue;
    Object.assign(a, { x: a.animal.x, z: a.animal.z, facing: 0, speed: 0, does: 'look' });
    show(a, { speed: 0, turn: 0 }, 0, 1);
  }
}

/** how long and how broad the trunk of one of a flock is that a hero can't walk through: half of each (m) */
const TRUNK = { sheep: [0.3, 0.25], cow: [0.72, 0.34] } as const;
/** This game's hero, walking, kept out of a sheep's and a cow's body: one steps aside for him, but a cow is slow to. */
function keepsOut(h: Seen | undefined, dt: number): void {
  if (!h || h.speed < 0.3) return;
  const { pos } = h.who;
  for (const a of roaming) {
    if (!ofHerd(a)) continue;
    const [long, broad] = TRUNK[a.animal.kind as keyof typeof TRUNK], dx = pos.x - a.x, dz = pos.z - a.z, sx = Math.sin(a.facing), cz = Math.cos(a.facing);
    const on = Math.max(-long, Math.min(long, dx * sx + dz * cz)), ox = dx - sx * on, oz = dz - cz * on, off = Math.hypot(ox, oz), short = broad + h.who.radius - off;
    if (short <= 0 || off < 1e-3) continue;
    const by = Math.min(short, dt * 5);
    pos.x += ox / off * by;
    pos.z += oz / off * by;
    resolveWorld(pos, h.who.radius);
  }
}
/** whether it's one of a flock: a sheep or a cow (flockDay.ts has what those past the palisade do) */
const ofHerd = ({ animal: { kind } }: Roaming): boolean => kind === 'sheep' || kind === 'cow';
/** how far from where it's going one that grazes puts its head down and crops its way there (m), and how slowly it does */
const CREEPS = 1.3, CREEP = 0.27;
const creeps = (a: Roaming): boolean => ofHerd(a) && a.does === 'feed' && a.bout === 'day' && a.pace === 0 && a.way.length === 1 && farLeft(a.x, a.z, a.way) < CREEPS;
/** A step or two on through the grass, its head down: whether there was room. */
function cropsOn(a: Roaming): boolean {
  const heads = a.facing + (rng() - 0.5) * 1.3, on = 0.45 + rng() * 0.75, x = a.x + Math.sin(heads) * on, z = a.z + Math.cos(heads) * on;
  if (Math.hypot(x - a.animal.x, z - a.animal.z) > a.animal.range || !openWay(a.x, a.z, x, z, a.habits.body)) return false;
  minds(a, 'day', [[x, z]]);
  return true;
}

const running = new WeakSet<Roaming>();
let nextBreeze = 0, nextHerd = 0;
function landscape(t: number): void {
  if (t < nextBreeze && nextBreeze - t < 4) return;
  nextBreeze = t + 1.8 + Math.random() * 0.6;
  const { x, z } = G.player.pos;
  const near = (p: { x: number; z: number }, reach: number): number => Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / reach);
  outdoors('leaves', near(BURROW, 23));
  outdoors('river', 1 - nearestOfRiver(x, z).off / 12);
  outdoors('mill', near(MILL, 14));
  for (const tower of TOWERS) {
    const here = near(tower, 13), { what } = VISTAS[tower.id];
    if (what === 'lake') outdoors('lake', here);
    else if (here > 0.4 && t > nextHerd) {
      call(what === 'mill' ? 'cow' : 'sheep', 13 - 5 * here);
      nextHerd = t + 12 + Math.random() * 9;
    }
  }
}

/** The animals' frame, while the village shows. */
export function updateAnimals(dt: number, active = false): void {
  if (invitation.dog && invitation.dog.pose.stroke === invitation.stroke) invitation.dog.pose.stroke = undefined;
  invitation.dog = undefined;
  invitation.stroke = undefined;
  if (G.mode !== 'menu' || G.arena.room) {
    heroes.clear();
    petFrame(dt, false, roaming, 0, routes);
    return;
  }
  seeFarCopies(G.camera.position);
  updateFlocks(dt);
  // (each of them, however far: one never told stayed at its whole sculpt across the village)
  for (const { beast, x, z } of roaming) beast.seenFrom(Math.hypot(G.camera.position.x - x, G.camera.position.y, G.camera.position.z - z));
  // (nor on a frame no time went by in, a game held still: how fast a hero goes is told by it)
  if (heldHome || !(dt > 0)) return;
  landscape(villageClock());
  leading = leadsVillage();
  lookAtHeroes(dt);
  const local = heroes.get(G.player);
  for (const a of roaming) {
    if (!petId(a.animal)) continue;
    for (const h of heroes.values()) {
      if ((leading || h === local) && threatened(a, h) && !wary(h.who, a.animal)) {
        frighten(h.who, a.animal);
        a.asks = 0;
      }
    }
  }
  petFrame(dt, active, roaming, local?.still ?? 0, routes);
  keepsOut(local, dt);
  const t = villageClock(), near = roaming.filter((a) => { const h = nearest(a); return Math.hypot(h.x - a.x, h.z - a.z) < SEEN; });
  if (scuffle && near.includes(scuffle.pair[0]) && near.includes(scuffle.pair[1])) scuffle.step(dt, near.filter(({ animal }) => animal.kind !== 'rooster'), leading);
  for (const a of near) {
    if (scuffle?.holds(a)) continue;
    if (leading && !scuffle?.meets(a)) thinks(a, t);
    goes(a, dt, t);
  }
  tellVillage(dt);
}

/** Each animal as it goes now (a harness's: `lab villagelife`). */
export const animalsNow = (): readonly Readonly<Roaming>[] => roaming;
