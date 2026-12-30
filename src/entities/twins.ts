// The Ossuary Twins (the Crypt's special boss wave, data/biomes.ts `bossWaves`; data/enemies.ts `twinslab` and
// `twinreliquary`, their numbers `TWINS`): two tall figures of stacked bone and grave cloth, linked by a glowing chain
// of bone, sharing one life (the toolkit's shared life: `shareHit`, `partnerOf` in entities/bossKit.ts). Their models
// are models/twins.ts.
//
// - **Slab**, broad, a tombstone for a weapon: the grave slam (the slab lifted a second, a ring before him, then brought
//   down) and a short shoulder charge at the nearest hero (its line ringed first, each game judging its own hero as the
//   charge passes, enemyAI's `twinCharge` fx).
// - **Reliquary**, thin, a casket of floating skulls: a volley of 3 to 5 skulls curving in on a hero (`skullVolley` fx,
//   each an arc ending where he stood), and, once Slab has stood hurt and unhit for `mend.untouched` s, a mend of the
//   pair's life over a channel a stun or a freeze breaks (`mend`, its hit at the channel's end).
// - **The chain**: past `chain.max` m apart it snaps tight, dragging both back together and hurting any hero within
//   `chain.reach` of its line (`chainSnap` fx): never stand between them. They work for it: Reliquary walks round to
//   the hero's far side from Slab (`roundBehind`), and with him about to stand on the chain's line they mark its lane
//   on the floor and haul it tight (`haul`).
// - **At half** the one that took more of the hits collapses (`twinFall` fx: no spoils from it) and the other takes its
//   power: faster, casting sooner, and gaining its brother's signature attack (Slab the volley, Reliquary the slam).
//   Wearing both down evenly leaves the stronger of them, Slab or the caster, no stronger than the other.
// - **Their belts** (entities/twinSkulls.ts): a few skulls on a rope at each one's waist, thrown now and then, Slab's
//   bombs bursting after a fuse and throwing a hero back, Reliquary's poison lying as a cloud; at half the one left
//   standing takes its brother's belt.
// Their warned hits never land together (`claimBeat`).
// - **Played in Versus** (`TWINS_MOVES`, entities/foeMoves.ts): each attack its AI starts on a key of its own, made where
//   the player aims, each twin showing its own; a possessed Slab's charge runs on by its own frame (`TWINS_FRAME`),
//   his player's steering waiting, as no AI runs to step it.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { TWINS } from '../data/foes/twins';
import { DAMAGE_TYPES, hurtPlayer } from '../combat/damage';
import { spawnProjectile } from '../combat/projectiles';
import { burst, col, particles, smokePuff } from '../fx/particles';
import { blowMarked, forgetDanger } from '../combat/dangers';
import { groundFlash, laneMark, shockwave } from '../fx/effects';
import { flash } from '../fx/lights';
import { addShake } from '../core/renderer';
import { sfx } from '../core/audio';
import { twinSounds } from '../core/sounds/twins';
import { schedule } from '../core/timers';
import { claimBeat, partnerOf, telegraphShare, telegraphTime, telegraphed } from './bossKit';
import { bossHooks } from './bossHooks';
import { possessed } from './possessed';
import { fx, seek } from './enemyAI';
import { meetHero, readHeroes } from './bossReads';
import { beltThrow, beltThrowAt, heldByBomb, inherit, showBelt } from './twinSkulls';
import { heroesJudgedHere } from '../net/role';
import type { Enemy } from './enemy';
import type { Player } from './player';
import type { FoeMove, MoveAim } from './foeMoves';

const T = TWINS;
/** the chain's light, bone lit gold from within; Slab's slam's and charge's ember; Reliquary's skulls' cold light */
export const CHAIN_LIGHT = 0xffd890;
/** the hauled chain's lane: the chain's own amber (its light's gold read as a pale board on the floor) */
const LANE = 0xd8741c;
const EMBER = 0xffb060, COLD = 0x8fe8ff;
/** the skulls' flight height (m) */
const SKULL_Y = 1.3;

const slabOf = (e: Enemy): boolean => e.type === 'twinslab';
/** the one left standing at half: faster, casting sooner, with its brother's attack too */
const alone = (e: Enemy): boolean => e.bossPhase >= 1 || !partnerOf(e);

/** Each twin's behaviour, where the fight is simulated. */
export function twinsAI(e: Enemy, dt: number): void {
  readHeroes(e, dt);
  const a = e.action;
  if (a) { if (a.name === 'charge') chargeStep(e); return; }
  const p = e.target!;
  e.faceTo(p.pos.x, p.pos.z);
  const { dx, dz, dist } = e.toPlayer();
  const lone = alone(e), pace = 1, partner = partnerOf(e);
  // (hauling on the chain: straight away from its brother till it snaps)
  if (partner && G.time < (e.brain.haulTill ?? 0)) {
    const bx = e.pos.x - partner.pos.x, bz = e.pos.z - partner.pos.z;
    seek(e, bx, bz, Math.hypot(bx, bz), pace);
    return;
  }
  if (partner && slabOf(e) && haul(e, partner)) return;
  if (e.cd <= 0 && (slabOf(e) ? slabAttack(e, dist, lone) : reliquaryAttack(e, dist, lone))) return;
  // (the chain held slack: back toward a brother drifting out of its reach)
  if (partner) {
    const bx = partner.pos.x - e.pos.x, bz = partner.pos.z - e.pos.z, apart = Math.hypot(bx, bz);
    if (apart > T.chain.max - SLACK) { seek(e, bx, bz, apart, pace); return; }
  }
  if (slabOf(e)) { if (dist > T.slam.ahead + 1) seek(e, dx, dz, dist, pace); return; }
  if (partner) { roundBehind(e, p, partner); return; }
  // (alone it keeps its distance, 9 to 13 m)
  if (dist > 13) seek(e, dx, dz, dist, pace);
  else if (dist < 9) seek(e, -dx, -dz, dist, pace * 0.7);
}

/** how far short of the chain's reach the pair turn back to each other (m) */
const SLACK = 3;

/** Reliquary's place, `flank` m off hero `p` on the far side of him from Slab (nearer as the chain allows, `least` at
 *  the least): walked to round him, never through him, so he's kept between the two. */
function roundBehind(e: Enemy, p: Player, slab: Enemy): void {
  const F = T.flank, from = Math.hypot(p.pos.x - slab.pos.x, p.pos.z - slab.pos.z);
  const keep = Math.max(F.least, Math.min(F.off, T.chain.max - SLACK - 0.5 - from));
  const mine = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z), there = Math.atan2(p.pos.x - slab.pos.x, p.pos.z - slab.pos.z);
  const off = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - keep;
  const round = Math.atan2(Math.sin(there - mine), Math.cos(there - mine));
  if (Math.abs(off) < 1 && Math.abs(round) < F.near) return;
  const across = Math.max(-1, Math.min(1, round * 2)), out = Math.max(-1, Math.min(1, -off / 2));
  const x = Math.cos(mine) * across + Math.sin(mine) * out, z = -Math.sin(mine) * across + Math.cos(mine) * out;
  seek(e, x, z, Math.hypot(x, z));
}

/** From Slab: the pair hauling on their chain where their hero is about to stand on its line, both free to: its
 *  lane marked on the floor for the warning while each walks straight off from the other, then snapped tight (`slabFrame`).
 *  A step off the line clears it; a stun or a freeze of either stops it. */
function haul(e: Enemy, r: Enemy): boolean {
  const C = T.chain, apart = Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z);
  if (G.time < (e.brain.haulT ??= G.time + C.first) || r.action || possessed(r) || held(e) || held(r) || apart < C.from) return false;
  const at = meetHero(e, e.target!, C.warn, T.leadMost);
  if (offLine(at.x, at.z, e.pos.x, e.pos.z, r.pos.x, r.pos.z).off > C.reach) return false;
  if (!claimBeat(C.warn, T.beat)) return false;
  e.brain.haulT = G.time + C.haulEvery;
  e.brain.haulTill = r.brain.haulTill = e.brain.snapAt = G.time + C.warn;
  // (what it strikes is the lane it marked, wherever a prop bends their way)
  Object.assign(e.brain, { ax: e.pos.x, az: e.pos.z, bx: r.pos.x, bz: r.pos.z });
  fx('chainHaul', e.id, r.id, e.pos.x, e.pos.z, r.pos.x, r.pos.z, C.warn);
  return true;
}
/** whether a twin can't haul: stunned or frozen */
const held = (e: Enemy): boolean => e.dazed > 0 || e.frozen > 0;

/** How far (x, z) is off the line from (ax, az) to (bx, bz), and the line's point nearest it. */
function offLine(x: number, z: number, ax: number, az: number, bx: number, bz: number): { off: number; cx: number; cz: number } {
  const lx = bx - ax, lz = bz - az, len2 = lx * lx + lz * lz || 1;
  const k = Math.max(0, Math.min(1, ((x - ax) * lx + (z - az) * lz) / len2));
  const cx = ax + lx * k, cz = az + lz * k;
  return { off: Math.hypot(x - cx, z - cz), cx, cz };
}

/** A warned attack `name` begun if its hit has its turn in the fight (`claimBeat`), its cooldown set after it. */
function begin(e: Enemy, name: string, every: number): number | null {
  const hitIn = telegraphTime(e, name) * telegraphShare(e, name)!;
  if (!claimBeat(hitIn, T.beat)) { e.cd = 0.25; return null; }
  e.cd = every * (alone(e) ? T.alone.sooner : 1);
  return hitIn;
}

function slabAttack(e: Enemy, dist: number, lone: boolean): boolean {
  // (a hero on his way out of the slam's reach is charged instead, where the charge has come round)
  const p = e.target!, charges = G.time >= (e.brain.chargeT ?? 0);
  if (dist < SLAM_REACH && !(charges && dist > CHARGE_FROM && farAsItLands(e, p) > SLAM_REACH)) return slam(e);
  if (beltThrow(e, dist)) return true;
  e.brain.chargeT ??= 0;
  const at = chargeMeets(e, p);
  if (G.time >= e.brain.chargeT && Math.hypot(at.x - e.pos.x, at.z - e.pos.z) < T.charge.reach + 0.5) {
    if (begin(e, 'charge', e.def.cooldown * 0.8) === null) return true;
    e.brain.chargeT = G.time + CHARGE_EVERY;
    charge(e, at.x, at.z);
    return true;
  }
  // (alone, his brother's skulls at a hero out of reach)
  if (lone && dist > 7 && dist < T.volley.reach) return volley(e);
  return false;
}

function reliquaryAttack(e: Enemy, dist: number, lone: boolean): boolean {
  const slab = partnerOf(e);
  if (slab && !lone && mendable(slab)) return mend(e, slab);
  // (alone, his brother's slab brought down on a hero who comes close)
  if (lone && dist < T.slam.ahead + T.slam.radius) return slam(e);
  if (beltThrow(e, dist)) return true;
  if (dist < T.volley.reach) return volley(e);
  return false;
}

/** Where a charge begun now meets hero `p`: his place as its rush gets there (it runs `charge.reach` m at most: at one
 *  it can't reach there it ended short of him). */
function chargeMeets(e: Enemy, p: Player): { x: number; z: number } {
  const warn = e.def.bossKit!.attacks!.charge.warn;
  let at: { x: number; z: number } = p.pos;
  for (let i = 0; i < 2; i++) at = meetHero(e, p, warn + Math.hypot(at.x - e.pos.x, at.z - e.pos.z) / T.charge.speed, T.leadMost);
  return at;
}

/** how far off a hero the slam's ring reaches, and the least a charge is worth (m) */
const SLAM_REACH = T.slam.ahead + T.slam.radius, CHARGE_FROM = 3.5;
/** How far off (m) hero `p` will be as a slam begun now lands. */
function farAsItLands(e: Enemy, p: Player): number {
  const at = meetHero(e, p, e.def.bossKit!.attacks!.slam.warn, T.leadMost);
  return Math.hypot(at.x - e.pos.x, at.z - e.pos.z);
}

/** The grave slam towards where its target will be halfway through its warning, as its AI brings it down (true: its
 *  turn taken, begun or not). */
function slam(e: Enemy): boolean {
  const at = meetHero(e, e.target!, e.def.bossKit!.attacks!.slam.warn / 2, T.leadMost);
  slamTo(e, Math.atan2(at.x - e.pos.x, at.z - e.pos.z));
  return true;
}

/** The grave slam: a ring `slam.ahead` m out along `way` for the warning (the slab held up a second), then down.
 *  False if its hit had no turn in the fight. */
function slamTo(e: Enemy, way: number): boolean {
  if (begin(e, 'slam', e.def.cooldown) === null) return false;
  const x = e.pos.x + Math.sin(way) * T.slam.ahead, z = e.pos.z + Math.cos(way) * T.slam.ahead;
  // (Reliquary's slam, its brother's power taken up at half: his own damage is lighter, so raised to near Slab's)
  const damage = e.damage * (slabOf(e) ? 1 : 1.2);
  telegraphed(e, 'slam', () => {
    fx('slam', x, z, T.slam.radius, EMBER, 1, damage, DAMAGE_TYPES.indexOf('physical'), e.id);
  }, { x, z, radius: T.slam.radius, color: EMBER });
  return true;
}

/** the shoulder charge's least time between two (s): its AI's own clock, `brain.chargeT` */
const CHARGE_EVERY = 7;

/** The shoulder charge at (ax, az), 2 m past it and `charge.reach` m at most: its line ringed for the warning, then a
 *  rush along it (`chargeStep`), each game judging its own hero as the charge passes him. */
function charge(e: Enemy, ax: number, az: number): void {
  const ox = e.pos.x, oz = e.pos.z;
  const way = Math.atan2(ax - ox, az - oz), reach = Math.min(T.charge.reach, Math.max(2, Math.hypot(ax - ox, az - oz) + 2));
  const tx = ox + Math.sin(way) * reach, tz = oz + Math.cos(way) * reach, warn = e.def.bossKit!.attacks!.charge.warn;
  const rings = Math.max(3, Math.ceil(reach / 3));
  for (let i = 1; i <= rings; i++) {
    const on = (reach * i) / rings;
    fx('tele', e.id, ox + Math.sin(way) * on, oz + Math.cos(way) * on, T.charge.width, warn, EMBER);
  }
  e.brain.cx = tx; e.brain.cz = tz; e.facing = e.targetFacing = way;
  telegraphed(e, 'charge', () => fx('twinCharge', e.id, ox, oz, tx, tz, e.damage * T.charge.hurt));
}

/** Where simulated, through the charge's rush: on along its line at the charge's speed until it's there. */
function chargeStep(e: Enemy): void {
  const a = e.action!, warn = e.def.bossKit!.attacks!.charge.warn;
  if (a.t < warn) return;
  const dx = e.brain.cx - e.pos.x, dz = e.brain.cz - e.pos.z, left = Math.hypot(dx, dz);
  if (left < 0.6) return;
  e.desired.set((dx / left) * T.charge.speed, 0, (dz / left) * T.charge.speed);
  e.targetFacing = Math.atan2(dx, dz);
}

/** Where skulls loosed now meet hero `p`, as they fly to where he'll be. */
function skullsMeet(e: Enemy, p: Player): { x: number; z: number } {
  let at: { x: number; z: number } = p.pos;
  // (their flight depends on where they're aimed: twice round is near enough)
  for (let i = 0; i < 2; i++) at = meetHero(e, p, Math.hypot(at.x - e.pos.x, at.z - e.pos.z) / T.volley.speed, T.volley.leadMost);
  return at;
}

/** A volley of skulls at its target: 3 to 5 (5 alone), each on an arc of its own ending where the hero will be. */
function volley(e: Enemy): boolean {
  volleyAt(e, () => e.target && { pos: skullsMeet(e, e.target) });
  return true;
}

/** The volley at the hero `at` gives as it's loosed (led 0.3 s on his way), or at the floor's point it gives; false if
 *  its hit had no turn in the fight. */
function volleyAt(e: Enemy, at: () => { pos: { x: number; z: number }; vel?: { x: number; z: number } } | null): boolean {
  if (begin(e, 'volley', e.def.cooldown) === null) return false;
  const n = alone(e) ? T.volley.most : T.volley.least + Math.floor(Math.random() * (T.volley.most - T.volley.least + 1));
  telegraphed(e, 'volley', () => {
    const p = at();
    if (!p) return;
    const tx = p.pos.x + (p.vel?.x ?? 0) * 0.3, tz = p.pos.z + (p.vel?.z ?? 0) * 0.3;
    fx('skullVolley', e.id, e.pos.x, e.pos.z, tx, tz, n, e.damage * (slabOf(e) ? 0.6 : 1));
  });
  return true;
}

/** the mend's cooldown, times Reliquary's own */
const MEND_EVERY = 1.6;

/** Whether the pair may be mended: Slab hurt and unhit `mend.untouched` s (his unhit time counted from the first look
 *  that finds the pair hurt, if no hit on him came first). */
const mendable = (slab: Enemy): boolean =>
  slab.life < slab.maxLife * 0.98 && G.time - (slab.brain.hitAt ??= G.time) >= T.mend.untouched;

/** Reliquary mending the pair's life through a channel (its hit at the channel's end): a stun or a freeze breaks it. */
function mend(e: Enemy, slab: Enemy): boolean {
  mendNow(e, slab);
  return true;
}

/** The mend begun; false if its hit had no turn in the fight. */
function mendNow(e: Enemy, slab: Enemy): boolean {
  const warn = e.def.bossKit!.attacks!.mend.warn;
  if (begin(e, 'mend', e.def.cooldown * MEND_EVERY) === null) return false;
  fx('twinMend', e.id, slab.id, warn);
  telegraphed(e, 'mend', () => {
    const s = partnerOf(e);
    if (!s) return;
    const life = Math.min(e.maxLife, e.life + e.maxLife * T.mend.heal);
    e.life = s.life = life;
    // (a fresh wait before the next: Slab must stand unhit again)
    s.brain.hitAt = G.time;
    fx('twinMended', e.id, s.id);
  });
  return true;
}

// --- what every game plays (enemyAI's fx) ---------------------------------------------------------

const foeOf = (id: number): Enemy | null => G.enemies.find((x) => x.id === id) ?? null;
/** the heroes judged here (its own, an AI hero it drives) that can be hit on the ground */
const grounded = (): Player[] => heroesJudgedHere().filter((p) => p.active && !p.airborne);

/** Slab's shoulder charge from (ox, oz) to (tx, tz) (`twinCharge` fx): each hero judged here hurt once if the charge's front
 *  passes within its width of him as it runs. */
export function chargeRan(id: number, ox: number, oz: number, tx: number, tz: number, damage: number): void {
  const len = Math.hypot(tx - ox, tz - oz), dur = len / T.charge.speed, ux = (tx - ox) / len, uz = (tz - oz) / len;
  const hit = new Set<Player>();
  const steps = Math.ceil(dur / 0.04);
  for (let i = 0; i <= steps; i++) {
    schedule((i / steps) * dur, () => {
      const at = (i / steps) * len, x = ox + ux * at, z = oz + uz * at;
      if (i % 3 === 0) smokePuff({ x, y: 0, z }, { count: 3, color: 0x2a241c, alpha: 0.35, size: 0.8, sizeEnd: 2, speed: 1.4, life: 0.7 });
      for (const p of grounded()) {
        if (hit.has(p) || Math.hypot(p.pos.x - x, p.pos.z - z) > T.charge.width / 2 + p.radius + 0.4) continue;
        hit.add(p);
        hurtPlayer(p, damage, 'physical', new Vec3(x, 0, z), { foe: foeOf(id), attack: 'charge' });
        burst(p.pos, { count: 14, color: EMBER, speed: 5, life: 0.4, size: 0.25 });
        if (p === G.player) addShake(0.35);
      }
    });
  }
  sfx.slam();
  addShake(0.25);
}

/** A volley of `n` skulls from (ox, oz) at (tx, tz) (`skullVolley` fx): each leaves swung out to its side and curves
 *  in on a circle's arc that ends where the hero stood, the same arcs on every game, each game's hero hurt by any that
 *  meets him. */
export function skullsLoosed(id: number, ox: number, oz: number, tx: number, tz: number, n: number, damage: number): void {
  const foe = foeOf(id), v = T.volley;
  const base = Math.atan2(tx - ox, tz - oz), d = Math.max(3, Math.hypot(tx - ox, tz - oz));
  for (let i = 0; i < n; i++) {
    // (swung out evenly either side: the middle one straight)
    const swing = n > 1 ? v.swing * (i / (n - 1) * 2 - 1) : 0;
    // (an arc leaving at `swing` off the line meets its end having turned twice that: its length d * swing / sin swing)
    const len = Math.abs(swing) > 1e-3 ? (d * swing) / Math.sin(swing) : d;
    const turn = (2 * swing * v.speed) / len;
    let heading = base + swing;
    const dir = new Vec3(Math.sin(heading), 0, Math.cos(heading));
    spawnProjectile({
      pos: new Vec3(ox + dir.x * 1.2, SKULL_Y, oz + dir.z * 1.2), dir, speed: v.speed, radius: v.radius, life: len / v.speed + 0.8,
      bend: -turn, straightens: 0.8, hostile: true, color: COLD, size: v.radius * 0.8, intensity: 3.2, glow: 2,
      trail: { color: COLD, colorEnd: 0x10283a, intensity: 1.1, size: v.radius * 1.6, rate: 50, life: 0.45 },
      // (turned on its arc until it has turned its whole, then straight on)
      tick: (p, dt) => {
        if (p.life < 0.8) return;
        heading -= turn * dt;
        p.vel.set(Math.sin(heading) * v.speed, 0, Math.cos(heading) * v.speed);
        p.pos.y = SKULL_Y;
      },
      onHit: (target, proj) => {
        hurtPlayer(target as Player, damage, 'vitality', proj.pos, { foe, attack: 'skull' });
        burst(proj.pos, { count: 14, color: COLD, speed: 4, life: 0.4, size: 0.28 });
      },
    });
  }
  twinSounds.skulls();
}

/** The chain about to be hauled tight (`chainHaul` fx): its lane on the floor from (ax, az) to (bx, bz), as wide as it
 *  strikes, over `warn` s; gone as either twin falls or is dazed. */
export function chainLane(id: number, other: number, ax: number, az: number, bx: number, bz: number, warn: number): void {
  const lx = bx - ax, lz = bz - az, reach = T.chain.reach;
  const lane = laneMark(ax, az, Math.atan2(lx, lz), Math.hypot(lx, lz), reach * 2, warn, LANE);
  const danger = blowMarked(ax, az, bx, bz, reach, warn, true);
  const away = (): void => { lane.cancel(); forgetDanger(danger); };
  for (const twin of [foeOf(id), foeOf(other)]) { twin?.onDeath.push(away); twin?.onDazed.push(away); }
}

/** The chain snapping tight between (ax, az) and (bx, bz) (`chainSnap` fx): each hero judged here hurt if he stands within its
 *  reach of the line between them; light and bone dust down its length. */
export function chainSnapped(id: number, ax: number, az: number, bx: number, bz: number, damage: number): void {
  const lx = bx - ax, lz = bz - az;
  // (a hero a bomb holds stunned is passed by: its stun is never a free hit for the chain)
  for (const p of grounded()) {
    if (heldByBomb(p)) continue;
    const { off, cx, cz } = offLine(p.pos.x, p.pos.z, ax, az, bx, bz);
    if (off < T.chain.reach + p.radius) {
      hurtPlayer(p, damage, 'physical', new Vec3(cx, 0, cz), { foe: foeOf(id), attack: 'chain' });
      burst(p.pos, { count: 12, color: CHAIN_LIGHT, speed: 5, life: 0.4, size: 0.25 });
    }
  }
  const len = Math.hypot(lx, lz), n = Math.ceil(len / 1.2);
  for (let i = 0; i <= n; i++) {
    const x = ax + (lx * i) / n, z = az + (lz * i) / n;
    burst(new Vec3(x, 1.6, z), { count: 3, color: CHAIN_LIGHT, speed: 2.5, life: 0.45, size: 0.2 });
  }
  groundFlash({ x: (ax + bx) / 2, z: (az + bz) / 2 }, { color: CHAIN_LIGHT, intensity: 1, radius: len * 0.4, life: 0.4 });
  flash({ color: CHAIN_LIGHT, intensity: 10, distance: len, life: 0.45, pos: { x: (ax + bx) / 2, y: 1.8, z: (az + bz) / 2 } });
  addShake(0.3);
  twinSounds.chain();
}

/** Reliquary's mend begun (`twinMend` fx): its murmur over the channel. Its motes are drawn by the frame hook. */
export function mendBegun(warn: number): void {
  twinSounds.mend(warn);
}

/** The mend done (`twinMended` fx): a wash of light over Slab. */
export function mendDone(id: number, slabId: number): void {
  const s = foeOf(slabId), r = foeOf(id);
  if (!s) return;
  shockwave(s.pos, { color: COLD, intensity: 1.4, from: 0.5, to: s.radius * 2.4, life: 0.6 });
  burst(new Vec3(s.pos.x, 2.5, s.pos.z), { count: 24, color: COLD, speed: 3, up: 3, life: 0.8, size: 0.25 });
  if (r) flash({ color: COLD, intensity: 8, distance: 8, life: 0.5, pos: { x: s.pos.x, y: 2, z: s.pos.z } });
}

/** One twin collapsing at half (`twinFall` fx): it falls, paying nothing; its brother's cue is its phase's. */
export function twinFell(id: number): void {
  const e = foeOf(id);
  if (!e || !e.alive) return;
  // (its belt taken up by its brother, before it's gone)
  inherit(e, partnerOf(e));
  e.noSpoils = true;
  e.die();
  twinSounds.fall();
  addShake(0.6);
}

// --- each frame, and their phases (entities/bossKit.ts) -------------------------------------------

const _a = new Vec3(), _b = new Vec3();

/** Each frame on every game, from Slab: the chain laid between them on his model (gone with either), and where
 *  simulated, its snap past its reach. */
function slabFrame(e: Enemy): void {
  const r = partnerOf(e), lay = e.model.root.userData.layChain as ((to: Vec3 | null, taut: number) => void) | undefined;
  // (the chain gone with him: his frame isn't run once he's fallen)
  if (!e.brain.chainLetGo) { e.brain.chainLetGo = 1; e.onDeath.push(() => lay?.(null, 0)); }
  if (!r || e.spawning > 0 || r.spawning > 0) { lay?.(null, 0); return; }
  const apart = Math.hypot(r.pos.x - e.pos.x, r.pos.z - e.pos.z);
  lay?.(_a.set(r.pos.x, 0, r.pos.z), Math.min(1, apart / T.chain.max));
  if (e.net) return;
  if (e.brain.snapAt && (held(e) || held(r))) e.brain.snapAt = e.brain.haulTill = r.brain.haulTill = 0;
  // (its lane still marked: not before the warning's end, however far apart they've walked)
  const hauling = (e.brain.snapAt ?? 0) > 0, hauled = hauling && G.time >= e.brain.snapAt;
  if (hauling && !hauled) return;
  if (!hauled && (apart <= T.chain.max || G.time < (e.brain.snapT ?? 0))) return;
  e.brain.snapAt = 0;
  e.brain.snapT = G.time + T.chain.every;
  const b = e.brain, [ax, az, bx, bz] = hauled ? [b.ax, b.az, b.bx, b.bz] : [e.pos.x, e.pos.z, r.pos.x, r.pos.z];
  fx('chainSnap', e.id, ax, az, bx, bz, e.damage * T.chain.hurt);
  // (both dragged back together, a share of the way each: a knock's travel is a sixth of its speed)
  const pull = apart * T.chain.drag * 0.5 * 6, ux = (r.pos.x - e.pos.x) / apart, uz = (r.pos.z - e.pos.z) / apart;
  e.knock.x += ux * pull; e.knock.z += uz * pull;
  r.knock.x -= ux * pull; r.knock.z -= uz * pull;
}

/** Each frame on every game, from Reliquary: motes drawn from it to Slab over a mend, and where simulated, a mend broken
 *  by a freeze (a daze cancels it of itself). */
function reliquaryFrame(e: Enemy): void {
  if (e.action?.name !== 'mend') return;
  if (!e.net && e.frozen > 0) { e.cancelAction(); return; }
  const s = partnerOf(e);
  if (import.meta.env?.FIGHT_SERVER || !s || Math.random() > 0.5) return;
  _a.set(e.pos.x, 3.2, e.pos.z); _b.set(s.pos.x, 2.6, s.pos.z);
  const k = Math.random();
  particles.glow.spawn({
    x: _a.x + (_b.x - _a.x) * k, y: _a.y + (_b.y - _a.y) * k + Math.sin(k * Math.PI) * 1.2, z: _a.z + (_b.z - _a.z) * k,
    vx: (_b.x - _a.x) * 0.3, vy: 0.3, vz: (_b.z - _a.z) * 0.3, life: 0.7, size: 0.35, sizeEnd: 0.05, color: col(COLD, 2.5), colorEnd: col(0x103040, 0.4),
  });
}

/** Where simulated, after a hit either lived through: at half, the one that took more collapses and the other is
 *  told its phase (faster, its brother's attack too). */
function hurt(e: Enemy): void {
  const p = partnerOf(e);
  if (!p || e.life >= e.maxLife * 0.5) return;
  const [fell, stands] = e.taken >= p.taken ? [e, p] : [p, e];
  fx('twinFall', fell.id);
  if (stands.bossPhase < 1) fx('bossPhase', stands.id, 1);
}

const cue = (e: Enemy): void => {
  twinSounds.rise();
  shockwave(e.pos, { color: slabOf(e) ? EMBER : COLD, intensity: 1.8, from: 1, to: 9, life: 0.9 });
};

for (const kind of ['twinslab', 'twinreliquary'] as const) {
  bossHooks(kind, {
    hurt,
    enter(e) { e.cd = Math.min(e.cd, 1.2); (e as { speed: number }).speed *= T.alone.faster; },
    cue,
    frame(e) {
      if (kind === 'twinslab') slabFrame(e);
      else reliquaryFrame(e);
      showBelt(e);
    },
  });
}

// --- a Versus player's twin (entities/foeMoves.ts) ------------------------------------------------

/** a cooldown as `begin` sets it: shorter for the one left standing */
const soon = (e: Enemy, s: number): number => s * (alone(e) ? T.alone.sooner : 1);
/** the hero aimed at, if he's still in the fight, else the floor's point aimed at */
const aimed = (aim: MoveAim) => (): { pos: { x: number; z: number }; vel?: { x: number; z: number } } =>
  (aim.hero?.active ? aim.hero : { pos: aim });

const slabSlam: FoeMove = {
  name: 'Grave Slam', about: 'Raise the tombstone a second, a ring before you, then bring it down on every hero in it.',
  every: (e) => soon(e, e.def.cooldown),
  can: slabOf,
  go: (e, aim) => slamTo(e, Math.atan2(aim.x - e.pos.x, aim.z - e.pos.z)),
};
/** Reliquary's own volley; Slab's is his brother's, taken up alone */
const volleyMove = (mine: boolean): FoeMove => ({
  name: 'Skull Volley',
  about: mine
    ? 'Loose 3 to 5 skulls that each curve in on an arc of its own to where you aim (5 alone).'
    : 'Your fallen brother\'s volley: 5 skulls curving in on where you aim.',
  every: (e) => soon(e, e.def.cooldown),
  can: (e) => (mine ? !slabOf(e) : slabOf(e) && alone(e)),
  go: (e, aim) => volleyAt(e, aimed(aim)),
});
const slabCharge: FoeMove = {
  name: 'Shoulder Charge', about: 'Ring a line the way you aim, then rush along it up to 12 m, battering any hero you meet.',
  every: () => CHARGE_EVERY,
  can: slabOf,
  go(e, aim) {
    if (begin(e, 'charge', e.def.cooldown * 0.8) === null) return false;
    e.brain.chargeT = G.time + CHARGE_EVERY;
    const at = aim.hero?.active ? aim.hero.pos : aim;
    charge(e, at.x, at.z);
    return true;
  },
};
const reliquaryMend: FoeMove = {
  name: 'Mend', about: 'Channel the pair\'s life back once Slab has stood hurt and unhit 5 s; a stun or a freeze breaks it.',
  every: (e) => e.def.cooldown * MEND_EVERY,
  can: (e) => !slabOf(e) && !alone(e),
  go(e) {
    const slab = partnerOf(e);
    return !!slab && mendable(slab) && mendNow(e, slab);
  },
};
const reliquarySlam: FoeMove = {
  name: 'Grave Slam', about: 'Your fallen brother\'s slam: a ring before you, then the slab brought down on every hero in it.',
  every: (e) => soon(e, e.def.cooldown),
  can: (e) => !slabOf(e) && alone(e),
  go: (e, aim) => slamTo(e, Math.atan2(aim.x - e.pos.x, aim.z - e.pos.z)),
};
/** a skull off the belt, the kind it has most of (its own on a tie), as its AI throws */
const beltMove = (slab: boolean): FoeMove => ({
  name: slab ? 'Bomb Skull' : 'Poison Skull',
  about: slab
    ? 'Throw a skull off your rope: it bursts after its fuse, hurting and stunning heroes in its glow. Few on the rope.'
    : 'Throw a skull off your rope: it lies in a poison cloud that hurts heroes inside. Few on the rope.',
  every: () => T.belt.every,
  can: (e) => slabOf(e) === slab,
  go: (e, aim) => beltThrowAt(e, aim),
});

/**
 * Each twin's moves, its main first (filtered by `can`: three each, Slab's brother's volley a fourth once he's alone):
 * Slab's slam, charge, bomb skull and, alone, the volley; Reliquary's volley, its mend (its slam in its place once it's
 * alone) and poison skull. The chain's snap isn't one: it snaps of itself as they drift apart.
 */
export const TWINS_MOVES: FoeMove[] = [
  slabSlam, volleyMove(true), slabCharge, reliquaryMend, reliquarySlam, beltMove(true), beltMove(false), volleyMove(false),
];

/** A played twin's own frame (`foeFrames`): Slab's charge run on along its line, his player's steering waiting till
 *  it's done. */
export const TWINS_FRAME = (e: Enemy): boolean => {
  if (e.action?.name !== 'charge') return false;
  chargeStep(e);
  return true;
};
