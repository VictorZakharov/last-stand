// The village's animals going about (data/villageAnimals.ts says which and where, world/animals.ts makes them): each
// wanders the ground it keeps to a straight clear way at a time, stops to feed, sit or look about, and takes the hero
// as its kind does: hens scatter from under his feet, the dog and the cats turn to look at him. Each game has its own;
// nothing of theirs is sent to a partner, and nothing stops a hero walking through one: it steps aside.
import type { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { mulberry } from '../util';
import { ANIMALS, HABITS, type Animal, type Habits, type Rest } from '../data/villageAnimals';
import { Eased, glance, Manner, SETS_OFF, SLOWS, TROTS_OFF, TURNS } from '../world/beasts/manner';
import { beastSkins, creature, type Creature, type Pose } from '../world/animals';
import { skinsAhead } from '../world/beasts/skinsAhead';
import type { Skin } from '../world/beasts/quadruped';
import { coatMaterial } from '../world/beasts/coat';
import { roamers } from '../world/places/oddments';
import { inRiver } from '../world/villageLand';
import { farCopySteps, seeFarCopies } from '../world/farCopies';
import { insidePalisade } from '../world/villagePlan';
import { lineClear } from '../world/navigation';
import { resolveWorld } from '../world/collision';
import { calling, CLAPS, CROW } from '../world/beasts/scuffle';
import { roosters } from '../core/sounds/rooster';
import { buildLater } from './behind';
import { Scuffle } from './roosterScuffle';
import { groundHeight } from '../world/ground';

/** An animal about the village: where it is, its way and where it's going, what it does and until when. */
export interface Roaming {
  animal: Animal; habits: Habits; beast: Creature; pose: Pose; x: number; z: number; facing: number; speed: number;
  to: [number, number] | null; does: Rest; until: number; fleeing: boolean; trots: boolean;
  /** it came up to the hero and stays by him, until he has been gone from it */
  met: boolean;
  manner: Manner; turning: Eased; pressing: Eased;
  /** when a rooster next crows (s, the game's clock) */
  crows: number; crowed: number; called: boolean;
}
const roaming: Roaming[] = [];
const rng = mulberry(77);
/** how far off an animal is still walked on (m): past it, it waits where it is */
const SEEN = 55;
/** how far clear of what stands it keeps past its body (m), and the ways tried for each walk */
const KEEPS = 0.12, TRIES = 14;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Whether a body of `r` walks straight from (x, z) to (tx, tz) on open ground: past what stands, no wall in its way. */
function openWay(x: number, z: number, tx: number, tz: number, r: number): boolean {
  if (!insidePalisade(tx, tz, r + 0.6) || !lineClear(x, z, tx, tz, r + KEEPS)) return false;
  const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.5);
  for (let k = 1; k <= steps; k++) {
    const at = { x: x + (tx - x) * k / steps, z: z + (tz - z) * k / steps }, px = at.x, pz = at.z;
    resolveWorld(at, r);
    if (Math.hypot(at.x - px, at.z - pz) > 0.02 || inRiver(px, pz, 0.6)) return false;
  }
  return true;
}

/** Its next walk: a clear way to somewhere on its ground, away from the hero where it flees him; none, it stays. */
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
    a.to = [tx, tz];
    a.fleeing = !!from;
    return;
  }
}

/** how near the hero one that comes to him stops (m), and how far he goes before it'd come to him again */
const BY_HIM = 1.35, GONE = 9;
/** It goes up to the hero where he stands, stopping a little short: whether there's a way. */
function comeToHim(a: Roaming, hero: { x: number; z: number }, away: number): boolean {
  const k = (away - BY_HIM) / away, tx = a.x + (hero.x - a.x) * k, tz = a.z + (hero.z - a.z) * k;
  if (!openWay(a.x, a.z, tx, tz, a.habits.body)) return false;
  a.to = [tx, tz];
  a.met = true;
  return true;
}

/** The player nearest it, a partner too: they all scatter hens. */
const nearestHero = (a: Roaming): Vec3 => G.players.reduce((best, { pos }) => (Math.hypot(pos.x - a.x, pos.z - a.z) < Math.hypot(best.x - a.x, best.z - a.z) ? pos : best), G.player.pos);

function step(a: Roaming, dt: number, t: number): void {
  const { habits, pose } = a, hero = nearestHero(a), away = Math.hypot(hero.x - a.x, hero.z - a.z);
  if (habits.flees && away < habits.flees && !a.fleeing) { a.to = null; nextWalk(a, hero); }
  if (away > GONE) a.met = false;
  if (habits.comes && !a.met && away < habits.comes && away > BY_HIM + 0.4 && G.player.vel.lengthSq() < 0.05) comeToHim(a, hero, away);
  if (a.to) {
    const dx = a.to[0] - a.x, dz = a.to[1] - a.z, left = Math.hypot(dx, dz), turn = wrap(Math.atan2(dx, dz) - a.facing);
    // (up on its feet before it goes, turned onto its way before it presses on, and slowing as it gets there)
    const up = a.fleeing || a.manner.up(pose), most = habits.turn * (a.fleeing ? 2 : 1);
    a.facing += a.turning.to(up ? Math.max(-most, Math.min(most, turn * 3.2)) : 0, a.fleeing ? 0.1 : TURNS, dt) * dt;
    // (with some way to go it trots, and drops back to a walk before it gets there)
    a.trots = !!habits.trot && left > (a.trots ? 0.9 : 2.4);
    const pace = a.fleeing ? habits.walk * 3.2 : a.trots ? Math.min(habits.trot!, habits.walk + (left - 0.9) * 1.3) : habits.walk;
    const wants = up ? pace * Math.max(0, Math.cos(turn)) ** 6 * Math.min(1, 0.1 + left * 1.9) : 0;
    a.speed = a.pressing.to(wants, a.fleeing ? 0.15 : wants < a.speed ? SLOWS : a.trots ? TROTS_OFF : SETS_OFF, dt);
    const go = Math.min(left, a.speed * dt);
    // (never sideways: along the way it faces, nudged onto its line by the turn above)
    if (left > 1e-4) { a.x += dx / left * go; a.z += dz / left * go; }
    if (left < 0.03) {
      a.to = null;
      a.fleeing = false;
      a.does = a.met && away < GONE / 2 ? 'sit' : habits.rests[Math.floor(rng() * habits.rests.length)];
      a.until = t + (a.does === 'stretch' ? 2.6 : habits.stops[0] + rng() * (habits.stops[1] - habits.stops[0]));
    }
  } else {
    a.speed = a.pressing.to(0, 0.1, dt);
    a.facing += a.turning.to(0, 0.2, dt) * dt;
    if (t >= a.until) {
      nextWalk(a, null);
      if (!a.to) a.until = t + 2;
    }
  }
  const still = !a.to;
  if (a.animal.kind === 'rooster') crows(a, still, away, t);
  show(a, { speed: still ? 0 : a.speed, turn: a.turning.is }, 0, dt);
}

/** how long from one crow of a rooster's to his next (s, from and to) */
const CROWS = [55, 130] as const;
/** He crows as he stands looking about, once in a while. */
function crows(a: Roaming, still: boolean, away: number, t: number): void {
  if (t >= a.crows && still && a.does === 'look' && a.manner.up(a.pose)) {
    a.crows = t + CROWS[0] + rng() * (CROWS[1] - CROWS[0]);
    a.crowed = t;
    a.called = false;
    a.until = Math.max(a.until, t + CLAPS + CROW + 0.4);
    roosters.wings(away);
  }
  const into = t - a.crowed;
  if (into >= CLAPS && !a.called && !a.to) { a.called = true; roosters.crow(away, a.animal.coat ? 1.12 : 1); }
  Object.assign(a.pose, a.to ? { flap: 0, crow: 0 } : calling(into));
}

/** `a` set down where it is, `high` off the ground, going so, and held as what it's about has it. */
function show(a: Roaming, going: { speed: number; turn: number }, high: number, dt: number): void {
  const { habits, pose } = a, t = G.time, hero = G.player.pos, away = Math.hypot(hero.x - a.x, hero.z - a.z);
  const still = !a.to, met = !!habits.greets && away < habits.greets, { kind, x: seed } = a.animal, fowl = kind === 'hen' || kind === 'rooster';
  pose.going = going;
  // (a hen pecks: down and up again and again; what grazes keeps its head down)
  const pecks = Math.max(0, Math.sin(t * 5.2 + seed)) ** 0.6 * (Math.sin(t * 0.9 + a.animal.z) > -0.3 && (pose.t * 0.21) % 1 > 0.22 ? 1 : 0);
  const looks = met ? Math.max(-1.1, Math.min(1.1, wrap(Math.atan2(hero.x - a.x, hero.z - a.z) - a.facing))) : still ? glance(t, Math.abs(seed)) : fowl ? 0 : glance(t, Math.abs(seed)) * 0.3;
  a.manner.ease(pose, {
    does: !still ? null : a.does === 'feed' && met && kind !== 'goat' ? 'look' : a.does, look: looks,
    wag: kind === 'dog' ? (met ? 13 : 3) : 1.6, pecks: fowl ? pecks : undefined,
  }, !a.beast.steps.resting, dt);
  pose.t = t + a.animal.x;
  a.beast.root.position.set(a.x, high + groundHeight(a.x, a.z), a.z);
  a.beast.root.rotation.y = a.facing;
  a.beast.pose(pose);
}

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
    if (other) scuffle = new Scuffle([one, other], { way: openWay, clear: clearRound, off: nextWalk, show }, mulberry(131));
  }));
}

/** Each animal stood on its bones and set down, one a piece. */
function* setDown(ahead: Map<string, Skin> | null): Generator<void, void, undefined> {
  const skins = ahead ?? (yield* beastSkins(ANIMALS));
  const { mats } = G.arena.village, scene = roamers.node;
  for (const animal of ANIMALS) {
    const beast = creature(animal.kind, animal.coat, skins.get(`${animal.kind} ${animal.coat}`)!, animal.kind === 'hen' || animal.kind === 'rooster' ? mats.house.dressed : coatMaterial()), at = { x: animal.x, z: animal.z };
    resolveWorld(at, HABITS[animal.kind].body + KEEPS);
    beast.root.name = `animal ${animal.kind}`;
    scene?.add(beast.root);
    roaming.push({
      animal, habits: HABITS[animal.kind], beast, ...at, facing: rng() * 6.28, speed: 0, to: null, does: 'look', until: G.time + rng() * 4,
      fleeing: false, trots: false, met: false, crows: G.time + 12 + rng() * 40, crowed: -99, called: true, manner: new Manner(animal.kind), turning: new Eased(), pressing: new Eased(), pose: { lie: 0, round: rng(), walk: 0, feed: 0, sit: 0, look: 0, wag: 1.6, t: 0 },
    });
    yield;
  }
}

/** The animals let go, to be queued afresh (a harness's: `lab village --only folkInTime`). */
export function forgetAnimals(): void {
  for (const { beast } of roaming) beast.root.removeFromParent();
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
    a.to = null;
    if (!on) continue;
    Object.assign(a, { x: a.animal.x, z: a.animal.z, facing: 0, speed: 0, does: 'look' });
    show(a, { speed: 0, turn: 0 }, 0, 1);
  }
}

/** The animals' frame, while the village shows. */
export function updateAnimals(dt: number): void {
  if (G.mode !== 'menu' || G.arena.room) return;
  seeFarCopies(G.camera.position);
  // (each of them, however far: one never told stayed at its whole sculpt across the village)
  for (const { beast, x, z } of roaming) beast.seenFrom(Math.hypot(G.camera.position.x - x, G.camera.position.y, G.camera.position.z - z));
  if (heldHome) return;
  const near = roaming.filter((a) => Math.hypot(G.player.pos.x - a.x, G.player.pos.z - a.z) < SEEN);
  if (scuffle && near.includes(scuffle.pair[0]) && near.includes(scuffle.pair[1])) scuffle.step(dt, near.filter(({ animal }) => animal.kind !== 'rooster'));
  for (const a of near) if (!scuffle?.holds(a)) step(a, dt, G.time);
}

/** Each animal as it goes now (a harness's: `lab villagelife`). */
export const animalsNow = (): readonly Readonly<Roaming>[] => roaming;
