// `lab yard`'s one cast: a skill pressed on its key over an aim in the training yard, from a stand chosen for it, and
// followed until the hero is free again: where it landed, what went furthest past the fence, and the dummy it struck.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { YARD, YARD_DUMMIES, yardClamp, yardClearance, yardToWorld } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import { clearEffects } from '../../../src/fx/effects';
import { clearProjectiles } from '../../../src/combat/projectiles';
import { pooledLights } from '../../../src/fx/lights';
import { lures } from '../../../src/combat/lures';
import { areaAt } from '../../../src/combat/skills/arrowRain';
import { pressing } from './cast';
import type { Enemy } from '../../../src/entities/enemy';
import type { Player } from '../../../src/entities/player';
import type { SkillDef, SkillKey } from '../../../src/types';

/** The skills cast standing close to what they strike (a blow, a self-cast, a short dash), else from afar. */
const CLOSE = new Set([
  'bloodrush', 'bullRush', 'cleave', 'crescent', 'glacialNova', 'ironBellow', 'potion', 'raiseShield', 'rampage',
  'savageFists', 'tempest', 'turnabout', 'twinFangs', 'unchained', 'wrath',
]);
/** The shots: where their first volley's projectiles end is how they land, read across the aim's line (not the
 *  Splintering Bolt's, which home on the nearest foe by design: aimed at an empty spot they turn to a dummy). */
const SHOTS = new Set(['cinderburst', 'fanShot', 'nockShot', 'piercingShot', 'powderhead', 'snarebloom']);
/** The skills cast only at a foe (Pounce leaps at the one at the aim): at an empty spot they rightly refuse. */
const AT_FOES = new Set(['pounce']);
/** The spells whose strike is lit where it lands (the pool's lights lit by the cast, away from the hero). */
const LIT = new Set(['starfall', 'stormcall']);

/** How a landing is read: an area's middle, the hero's arrival, a lure, a lit strike, a shot across its line, a
 *  roaming storm's nearest pass (its light, which follows it). */
export type Reading = 'area' | 'arrival' | 'lure' | 'lit' | 'across' | 'path';
/** How far a landing may lie from where it was aimed (m), by how it's read; a lit strike adds its scatter. */
const TOLERANCE: Record<Reading, number> = { area: 0.5, arrival: 0.7, lure: 0.7, lit: 0.7, across: 0.7, path: 0.7 };
/** How far in from the fence the hero stands (m), and the grid his stands are chosen on. */
const STAND_IN = 0.7;
const STAND_STEP = 0.5;
/** How far out from a dummy's middle the hero stands for a close skill (m), and from an empty spot. */
const CLOSE_STAND = 1.6;
const CLOSE_EMPTY = 1.5;
/** A ranged skill's stand: this share of its range, at most this far (m). */
const RANGE_SHARE = 0.7;
const RANGED_MOST = 7;
/** How far a dummy not aimed at must stand off the line from the stand to the aim (m), so it takes no shot. */
const LINE_CLEAR = 1.1;
/** The frames a case settles before its press, and the most it is followed for. */
const SETTLE = 8;
const MOST_FRAMES = 330;
/** How long a key is held (s): a channel's, a drawn shot's (with a quiver's fetch), an aimed skill's. A channel's is
 *  long enough for Hailfletch's arrows, each falling on a spot anywhere in its 4.2 m, to strike a dummy in its middle
 *  in every run: held 2.6 s, about one in twelve casts dealt it none. */
const CHANNEL_HOLD = 4.5;
const AIMED_HOLD = 0.4;
const DRAW_EXTRA = 0.3;
/** How long a case is followed after the hero is free again (s), and past a skill's own duration at most. */
const AFTER = 0.6;
const LASTING_MOST = 4;
/** The hero's size on the floor (m): an arrival at a dummy stands off it by both. */
const HERO_RADIUS = 0.45;
/** The frame's length the lab steps (s). */
const FRAME = 1 / 60;

/** Where a cast is aimed, by name. */
export interface Target {
  name: string;
  at: Vec3;
  /** the dummy it is aimed at, whose meter must register a damaging skill's hit */
  dummy?: Enemy;
  /** past the fence: the cast refuses or is contained */
  outside?: boolean;
}

/** What one cast did. */
export interface Outcome {
  /** where it landed, read as its skill is (null: nothing read) */
  landed: Vec3 | null;
  /** how far it landed from where it was aimed, past what its reading allows (m; null: nothing read) */
  off: number | null;
  /** what its reading allows (m) */
  allowed: number;
  /** the most anything of it went past the fence (m; negative: it all stayed that far inside) */
  past: number;
  /** what went furthest past */
  pastWhat: string;
  /** the dummy aimed at registered damage (null: none aimed at) */
  struck: boolean | null;
  /** it was cast: Energy spent, a cooldown or a channel begun, or something of it seen */
  cast: boolean;
  /** how far from the aim the hero stood (m) */
  stood: number;
  /** it is cast only at a foe, and none stood at the aim */
  needsFoe: boolean;
}

/** A point of the yard's own frame on the ground. */
export function ground(across: number, along: number): Vec3 {
  const [x, z] = yardToWorld(across, along);
  return new Vec3(x, groundHeight(x, z), z);
}

/** The flat distance between two points. */
function flat(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** How far `at` lies off the segment from `from` to `to` (m). */
function offSegment(at: { x: number; z: number }, from: Vec3, to: Vec3): number {
  const wx = to.x - from.x, wz = to.z - from.z;
  const length2 = wx * wx + wz * wz;
  const t = length2 > 0 ? Math.max(0, Math.min(1, ((at.x - from.x) * wx + (at.z - from.z) * wz) / length2)) : 0;
  return Math.hypot(from.x + wx * t - at.x, from.z + wz * t - at.z);
}

/** How far `at` lies across the line from `from` through `to` (m); behind `from`, never on it. */
function across(at: Vec3, from: Vec3, to: Vec3): number {
  const way = new Vec3(to.x - from.x, 0, to.z - from.z).normalize();
  const dx = at.x - from.x, dz = at.z - from.z;
  if (dx * way.x + dz * way.z < 0) return Infinity;
  return Math.abs(dx * way.z - dz * way.x);
}

/** How far from the aim the hero stands to cast `def` at `target`. */
function standDistance(def: SkillDef, target: Target): number {
  if (CLOSE.has(def.impl)) return target.dummy ? CLOSE_STAND : CLOSE_EMPTY;
  if (def.minRange) return def.minRange + 0.5;
  return Math.min((def.range ?? 10) * RANGE_SHARE, RANGED_MOST);
}

/** Whether no dummy but the one aimed at stands near the line from `stand` to the aim. */
function lineClear(stand: Vec3, target: Target): boolean {
  return YARD_DUMMIES.every(([x, z]) => {
    if (target.dummy && Math.hypot(target.dummy.pos.x - x, target.dummy.pos.z - z) < 0.3) return true;
    return offSegment({ x, z }, stand, target.at) > LINE_CLEAR && Math.hypot(stand.x - x, stand.z - z) > LINE_CLEAR;
  });
}

/** Where the hero stands for a cast at `target`: inside the fence, as near the skill's distance as the yard allows,
 *  with no other dummy in the way; past the fence, 3.5 m in from it on the same line. */
export function standFor(def: SkillDef, target: Target): Vec3 {
  if (target.outside) return ground(1, YARD.halfZ - 3.5);
  const want = standDistance(def, target);
  let best: Vec3 | null = null;
  let bestMiss = Infinity;
  for (let a = -YARD.halfX + STAND_IN; a <= YARD.halfX - STAND_IN; a += STAND_STEP) {
    for (let b = -YARD.halfZ + STAND_IN; b <= YARD.halfZ - STAND_IN; b += STAND_STEP) {
      const stand = ground(a, b);
      if (!lineClear(stand, target)) continue;
      const miss = Math.abs(flat(stand, target.at) - want);
      if (miss < bestMiss - 1e-6) {
        best = stand;
        bestMiss = miss;
      }
    }
  }
  if (!best) throw new Error(`lab: yard: no clear stand for ${def.impl} at the ${target.name}`);
  return best;
}

/** How a skill's landing is read, or null where it has none to read. */
export function readingOf(def: SkillDef): Reading | null {
  if (def.impl === 'arrowRain') return 'area';
  if (def.impl === 'blink') return 'arrival';
  if (def.impl === 'strawman') return 'lure';
  if (LIT.has(def.impl)) return 'lit';
  if (def.impl === 'maelstrom') return 'path';
  if (SHOTS.has(def.impl)) return 'across';
  return null;
}

/** Where `def` should land aimed at `aim`: the aim, or Hailfletch's area as it places it (pushed out to its least
 *  reach from the hero). */
function expectedOf(hero: Player, def: SkillDef, aim: Vec3): Vec3 {
  // (the roaming storm's whole body is held inside the fence, #1193: it rolls to the aim as far as that lets it)
  if (def.impl === 'maelstrom') {
    const [x, z] = yardClamp(aim.x, aim.z, def.radius ?? 0);
    return new Vec3(x, 0, z);
  }
  if (def.impl !== 'arrowRain') return new Vec3(aim.x, 0, aim.z);
  return areaAt(hero, def as Parameters<typeof areaAt>[1], aim.x, aim.z, new Vec3());
}

/** How far from the aim `def` may land, read as `reading`, aimed at `target` (m). */
function allowedFor(def: SkillDef, reading: Reading, target: Target): number {
  // (each of a scattered strike's crystals lands within its scatter of the aim, so their middle does)
  if (reading === 'lit') return TOLERANCE.lit + (def.scatter ?? 0);
  // (he comes out beside a dummy aimed at, not inside it)
  if (reading === 'arrival' && target.dummy) return TOLERANCE.arrival + target.dummy.radius + HERO_RADIUS;
  return TOLERANCE[reading];
}

/** How long `def`'s key is held (s). */
function holdFor(hero: Player, def: SkillDef): number {
  if (def.channel) return CHANNEL_HOLD;
  if (def.draw) return (hero.cls.quiver?.fetch ?? 0) + def.draw + DRAW_EXTRA;
  if (def.aimed) return AIMED_HOLD;
  return 0;
}

/** The pool's lights as they stand (each one's place, and whether it's lit), to tell the cast's own apart. */
function lightsNow(): { at: Vec3; lit: boolean }[] {
  return pooledLights().map((light) => ({ at: light.position.clone(), lit: light.intensity > 0.01 }));
}

/** The middle of some points, or null for none. */
function middleOf(points: Vec3[]): Vec3 | null {
  if (!points.length) return null;
  const sum = points.reduce((total, point) => total.add(point), new Vec3());
  return sum.multiplyScalar(1 / points.length);
}

/** What a channel's state may hold that lands: Hailfletch's area and its showers' arrows, each where it comes down. */
interface ChannelLike {
  center?: Vec3;
  showers?: { arrows: { to: Vec3 }[] }[];
}

/** A projectile as the follow reads it. */
interface Flying {
  pos: Vec3;
  alive: boolean;
  hostile: boolean;
}

/** Everything a cast is followed by, frame by frame: what went furthest past the fence, and where it landed. */
class Follow {
  past = -Infinity;
  pastWhat = 'nothing';
  seen = false;
  private area: Vec3 | null = null;
  private readonly lit: Vec3[] = [];
  /** the first volley's shots (those first seen in one frame), each as it was last seen */
  private volley: Flying[] = [];
  private volleyEnds: Vec3[] = [];
  /** a channel's state, kept after it ends: Hailfletch's showers fall on after its key is let go */
  private channel: ChannelLike | null = null;
  private readonly luresBefore = lures.length;
  private readonly lights = lightsNow();

  constructor(private readonly hero: Player) {}

  /** One point of the cast's, how far past the fence it is weighed. */
  private weigh(at: Vec3, what: string): void {
    this.seen ||= what !== 'the hero';
    const past = -yardClearance(at.x, at.z);
    if (past <= this.past) return;
    this.past = past;
    this.pastWhat = what;
  }

  /** The lights the cast lit (off before it, or moved since), away from the hero. */
  private castLights(): Vec3[] {
    const lit: Vec3[] = [];
    pooledLights().forEach((light, i) => {
      if (light.intensity <= 0.01) return;
      const was = this.lights[i];
      if (was.lit && was.at.distanceTo(light.position) < 0.01) return;
      if (flat(light.position, this.hero.pos) < 1.5) return;
      lit.push(light.position.clone());
    });
    return lit;
  }

  /** The shots: the first frame's are the volley, followed to their ends. */
  private shots(): void {
    const flying = (G.projectiles as Flying[]).filter((shot) => !shot.hostile && shot.alive);
    for (const shot of flying) this.weigh(shot.pos, 'a shot');
    if (!this.volley.length && flying.length) this.volley = flying;
    this.volleyEnds = this.volley.map((shot, i) => (shot.alive ? shot.pos.clone() : this.volleyEnds[i] ?? shot.pos));
  }

  frame(): void {
    const hero = this.hero;
    this.weigh(hero.pos, 'the hero');
    this.shots();
    const lit = this.castLights();
    for (const at of lit) this.weigh(at, 'a light');
    this.lit.push(...lit);
    for (const lure of lures.slice(this.luresBefore)) this.weigh(lure.pos, 'a lure');
    if (hero.channel) this.channel = hero.channel.state as ChannelLike;
    const center = hero.channel ? this.channel?.center : undefined;
    if (center) {
      this.area = center.clone();
      this.weigh(center, 'its area');
    }
    for (const shower of this.channel?.showers ?? []) {
      for (const arrow of shower.arrows) this.weigh(arrow.to, 'a falling arrow');
    }
  }

  /** Where it landed, read as `reading` says. */
  landed(reading: Reading | null): Vec3 | null {
    if (reading === 'area') return this.area;
    if (reading === 'arrival') return this.hero.pos.clone();
    if (reading === 'lure') return lures.length > this.luresBefore ? lures[lures.length - 1].pos.clone() : null;
    if (reading === 'lit') return middleOf(this.lit);
    if (reading === 'across') return middleOf(this.volleyEnds);
    return null;
  }

  /** The nearest the cast's lights came to `to` (m), or null for none lit. */
  nearestPass(to: Vec3): number | null {
    if (!this.lit.length) return null;
    return Math.min(...this.lit.map((at) => flat(at, to)));
  }

  /** Every place the cast's lights were lit. */
  litPoints(): Vec3[] {
    return this.lit;
  }

  /** The lures the cast left, taken away so the next case starts clear. */
  clearLures(): void {
    lures.length = this.luresBefore;
  }
}

/** The yard clear of what the last cast left, and the hero ready to cast anything. */
export function clearUp(hero: Player): void {
  hero.walkTo = null;
  clearEffects();
  clearProjectiles();
  hero.cooldowns.clear();
  // (Bloodrush's cost doubles each cast within its cooldown, which the measure's casts back to back would run up)
  hero.costRuns.clear();
  hero.energy = hero.stats.maxEnergy;
  hero.life = hero.stats.maxLife;
}

/** Counts what the dummy's meter records from now on (its burst starts again after a lull, so its own total won't
 *  do); returns the count and what puts the meter back. */
function countHits(dummy: Enemy | undefined): { hits: () => number; done: () => void } {
  const meter = dummy?.meter;
  if (!meter) return { hits: () => 0, done: () => {} };
  let hits = 0;
  const record = meter.record;
  meter.record = (amount: number) => {
    hits++;
    record.call(meter, amount);
  };
  return { hits: () => hits, done: () => { meter.record = record; } };
}

/** `def` cast at `target` on its key from where it is cast at it, and followed. `canary`: every frame's aim pinned
 *  to the yard's middle. */
export async function castAt(
  lab: Lab,
  def: SkillDef,
  key: SkillKey,
  target: Target,
  canary: boolean
): Promise<Outcome> {
  const hero = G.player;
  clearUp(hero);
  const stand = standFor(def, target);
  hero.place(stand, Math.atan2(target.at.x - stand.x, target.at.z - stand.z));
  const aimed = canary ? ground(0, 0) : target.at;
  await lab.step(SETTLE, () => ({ aim: aimed }));
  clearUp(hero);
  if (def.perStack) hero.frenzy = 5;
  const expected = expectedOf(hero, def, target.at);
  const counted = countHits(target.dummy);
  const follow = new Follow(hero);
  const holdFrames = Math.max(1, Math.round(holdFor(hero, def) / FRAME));
  const lastingFrames = Math.round(Math.min(LASTING_MOST, def.duration ?? 0) / FRAME);
  let freeFor = 0;
  let cast = false;
  try {
    for (let frame = 0; frame < MOST_FRAMES; frame++) {
      const held = frame < holdFrames;
      await lab.step(1, () => pressing(key, aimed, held));
      follow.frame();
      // (a channel begun counts: Lifethread costs nothing and has no cooldown)
      cast ||= hero.energy < hero.stats.maxEnergy - 0.5 || hero.cooldowns.size > 0 || hero.channel !== null;
      const busy = held || hero.casting || hero.channel || hero.dash;
      freeFor = busy ? 0 : freeFor + 1;
      if (freeFor * FRAME >= AFTER && frame >= holdFrames + lastingFrames) break;
    }
  } finally {
    counted.done();
  }
  const reading = readingOf(def);
  const landed = reading === 'path' ? middleOf(follow.litPoints()) : follow.landed(reading);
  follow.clearLures();
  const allowed = reading ? allowedFor(def, reading, target) : 0;
  let off: number | null = null;
  if (reading === 'path') off = follow.nearestPass(expected);
  else if (landed && reading === 'across') off = across(landed, stand, target.at);
  else if (landed) off = flat(landed, expected);
  return {
    landed,
    off,
    allowed,
    past: follow.past,
    pastWhat: follow.pastWhat,
    struck: target.dummy ? counted.hits() > 0 : null,
    cast: cast || follow.seen,
    stood: flat(stand, target.at),
    needsFoe: AT_FOES.has(def.impl) && !target.dummy,
  };
}
