// Bloodrush: the warrior with both hands empty (#400). Aimed while its key is held, its way and all it strikes shown
// (`showRush`), a reckless dash of `range` m along the aim, low and
// shoulder first, through a line of foes: he goes through their very bodies (`parts`), a boss's too, each struck once as he
// passes and thrown aside, and none is carried (Bull Rush's is a weapon's charge, carrying what it meets). It builds no Frenzy and its hits don't hold the decay off
// (`holdsNoFrenzy`), and at a full Frenzy it has no cooldown (`freeAtFullFrenzy`, combat/frenzyRules.ts): dashed again
// and again there, the Frenzy runs down unless his fists land or a foe's blow does, and each dash within its cooldown
// costs twice the last (`overCooldownCost`, `Player.costOf`), its own back once its cooldown has run since the last.
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { evades } from '../../entities/evade';
import { crackDecal } from '../../fx/effects';
import { scorchMark } from '../../fx/marks';
import { particles, col, smokePuff, debris } from '../../fx/particles';
import { addShake, kickFov, liftView, rollView, tipView } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { rand } from '../../util';
import { hurtPropsIn, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { fistMark } from '../fistMark';
import { rushWake, rushWakeSample } from '../../fx/rushWake';
import { carrySpeed } from './pounce';
import { FRENZY, POUNCE } from '../../data/balance';
import { DashPreview, metOn, runOn, wayTo } from './dashPreview';
import { laneGround } from '../../fx/strikeGround';
import { groundHeight } from '../../world/ground';
import { yardBinds, yardDashLen } from '../../game/yardBounds';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { RUSH_BRACE, rushTime } from '../../entities/parting';
import { queryFoeRadius } from '../../world/foeGrid';

const _bloodFoes: Enemy[] = [];

type Def = Needs<'damage' | 'range' | 'speed'>;

/** the push-off before it goes, and the stop after it (s): with its run (`range` / `speed`, 0.27 s) Bull Rush's shares
 *  of its whole, so the model's charge legs keyed to those carry it (models/warrior.ts `chargeLegs`) */
const BRACE = RUSH_BRACE, HOLD = 0.27;
/** how much of a full Pounce's speed its dash puts behind a Wrath cast as it ends (`leapSpeed`) */
const RUSH_SPEED = 0.6;
/** how much further he may go to come out behind one that stands its ground, a boss above all (m) */
const FURTHER = 2.6;
/** how far to its own side a foe he goes through is thrown, against on along his way, and how hard */
const ASIDE = 1.6, THROWS = 5;
/** it meets what comes within this of its middle, past the foe's size (m) */
const REACH = 1.1;
const DUST = 0x2a241c, BLOOD = 0xff3a1a;
/** blood as it shows (linear: drops dark, the mist a little brighter), drawn blended, not as light: from play, "blood
 *  rush need a visual efffect to indicate some hint on blood" (its trail was orange sparks and dust) */
const GORE = { drop: 0x9a0808, mist: 0xa81414 };

/**
 * Blood thrown from `at` along `dir` (flat): `count` drops flung on and up that fall and lie a moment where they land,
 * and a puff of red mist hanging where they left. Blended, so it reads as blood whatever the light, and adds no light.
 */
function bloodSpray(at: { x: number; y: number; z: number }, dir: Vec3, count: number): void {
  for (let i = 0; i < count; i++) {
    const s = rand(2, 6), side = rand(-1.6, 1.6);
    particles.smoke.spawn({
      x: at.x + rand(-0.12, 0.12), y: at.y + rand(-0.15, 0.15), z: at.z + rand(-0.12, 0.12),
      vx: dir.x * s - dir.z * side, vy: rand(0.5, 3.5), vz: dir.z * s + dir.x * side,
      life: rand(0.6, 1), size: rand(0.03, 0.08), sizeEnd: 0.03, color: col(GORE.drop), alpha: 0.95, gravity: 16, drag: 0.6,
    });
  }
  smokePuff(at, { count: 2, color: GORE.mist, alpha: 0.28, size: 0.3, sizeEnd: 0.8, life: 0.35, speed: 1.2, rise: 0.2 });
}

/** the stone broken under each stride: how far apart (m), how wide (m) and how long it glows (s) */
const STRIDE = { every: 1.25, cracks: 1.15, glows: 1.6 };

/**
 * The dash through his own eyes (from play: "bloodrush needs better visual effects in 1st person": all of its blood
 * and dust was behind him or round his body, where the eyes don't see, and the view only widened a little). The view
 * sinks as he braces, drops in behind his lead shoulder and rolls with it as he goes, wider with the speed, and is
 * thrown forward and down onto his front foot as he stops (`EYES`: m, rad, degrees).
 */
const EYES = { brace: 0.1, low: 0.16, roll: 0.07, tip: 0.07, fov: 11, stop: 0.14 };

/** His own view at `t` s of the dash of `dur` s, `stopped` once it has come to its stop. */
function rushView(t: number, dur: number, stopped: boolean): void {
  if (t < BRACE) { liftView(-EYES.brace * (t / BRACE)); return; }
  if (!stopped && t <= dur) {
    const go = Math.min(1, (t - BRACE) / 0.06);
    liftView(-EYES.low * go); rollView(EYES.roll * go); tipView(EYES.tip * go); kickFov(EYES.fov);
    return;
  }
  const settle = Math.exp(-(t - dur) / 0.1);
  if (settle > 0.03) { liftView(-EYES.stop * settle); tipView(EYES.tip * 1.5 * settle); }
}

/** What rushes at his eyes as he goes from `p` along `dir`: pale streaks of air from ahead, and his own blood torn
 *  off him and thrown on ahead to fall back past the view (blended drops and mist, not light). */
function rushAtEyes(p: Vec3, dir: Vec3): void {
  for (let i = 0; i < 3; i++) {
    const side = rand(-1.8, 1.8), ahead = rand(3.5, 6.5);
    particles.glow.spawn({
      x: p.x - dir.z * side + dir.x * ahead, y: rand(0.3, 2.4), z: p.z + dir.x * side + dir.z * ahead,
      vx: -dir.x * rand(14, 20), vz: -dir.z * rand(14, 20),
      life: rand(0.18, 0.3), size: rand(0.04, 0.07), sizeEnd: 0, color: col(0xf0d8d0, 0.9), colorEnd: col(0x601010, 0.15),
    });
  }
  for (let i = 0; i < 2; i++) {
    const side = rand(-1.3, 1.3), ahead = rand(4, 7);
    particles.smoke.spawn({
      x: p.x - dir.z * side + dir.x * ahead, y: rand(0.6, 2), z: p.z + dir.x * side + dir.z * ahead,
      vx: -dir.x * rand(6, 12), vy: rand(-0.5, 1), vz: -dir.z * rand(6, 12),
      life: rand(0.3, 0.5), size: rand(0.05, 0.1), sizeEnd: 0.04, color: col(GORE.drop), alpha: 0.9, gravity: 6, drag: 0.4,
    });
  }
  if (Math.random() < 0.5) {
    const side = rand(-1.5, 1.5), ahead = rand(4.5, 7);
    particles.smoke.spawn({
      x: p.x - dir.z * side + dir.x * ahead, y: rand(0.8, 1.8), z: p.z + dir.x * side + dir.z * ahead,
      vx: -dir.x * rand(4, 8), vy: rand(0, 0.4), vz: -dir.z * rand(4, 8),
      life: rand(0.35, 0.5), size: rand(0.3, 0.5), sizeEnd: 1, color: col(GORE.mist), alpha: 0.22, drag: 1.5,
    });
  }
}

/** How far a dash of `range` from `from` along `dir` goes: on out of the far side of one that gives no way (a boss, a dummy) if it
 *  would end inside it. */
function clearOf(from: Vec3, dir: Vec3, range: number, radius: number): number {
  let far = range;
  for (const foe of G.enemies) {
    if (!foe.alive || !(foe.boss || foe.def.dummy)) continue;
    const x = foe.pos.x - from.x, z = foe.pos.z - from.z, along = x * dir.x + z * dir.z, across = x * dir.z - z * dir.x;
    const room = foe.radius + radius + 0.1;
    if (Math.abs(across) >= room) continue;
    const half = Math.sqrt(room * room - across * across);
    if (range > along - half && range < along + half && along + half <= range + FURTHER) far = Math.max(far, along + half);
  }
  return far;
}

/** The way covered by `u` of the dash: nothing while it braces, then flat out, slowing over its last fifth. */
function pace(brace: number): (u: number) => number {
  return (u) => {
    if (u <= brace) return 0;
    const x = (u - brace) / (1 - brace);
    return x < 0.8 ? x / 0.9 : (0.8 + (x - 0.8) * (1 - (x - 0.8) / 0.4)) / 0.9;
  };
}

const preview = new DashPreview('bloodrush');
/** The way he would dash for the aim at `target`, and everyone he would go through. */
function showRush(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) { preview.show(player, def, null, dt); return; }
  const from = { x: player.pos.x, z: player.pos.z }, way = wayTo(player, target);
  const room = yardBinds() ? yardDashLen(from.x, from.z, way.x, way.z) : Infinity;
  const run = runOn(player, way, Math.min(room, clearOf(player.pos, new Vec3(way.x, 0, way.z), def.range, player.radius))), { far } = run;
  const end = run.at(far);
  const near: Enemy[] = [];
  queryFoeRadius(from.x, from.z, far + REACH, near);
  preview.show(player, def, {
    ground: laneGround({ from, ...run.to(far), half: REACH * 0.8 }),
    struck: near.filter((foe) => foe.alive && !foe.spawning && foe.struckBy(player) && metOn(run, foe, far, REACH)),
    at: { x: end.x, y: groundHeight(end.x, end.z) + 1.1, z: end.z },
  }, dt);
}

const skill: InstantSkill = {
  anim: 'bloodrush',
  aim: (player, def, target, dt) => showRush(player, def as Def, target, dt),
  warm: () => [rushWakeSample()],
  dashes: true,
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'physical', note: 'each foe it passes through, once' }],
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const dir = new Vec3(target.x - player.pos.x, 0, target.z - player.pos.z);
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    dir.normalize();
    const far = clearOf(player.pos, dir, def.range, player.radius);
    // (in the same time, or his legs' strides would not fit it)
    const dur = rushTime(def), run = dur - BRACE;
    const hit = new Set<Enemy>(), struck = new Set<Prop>();
    let launched = false, dust = 0, stopped = false;
    let strode = 0;
    sfx.bloodrush(BRACE, run);
    // (he faces the way he goes, a punch held charged or not: `pounce.ts`)
    player.facing = Math.atan2(dir.x, dir.z);
    // (open, and its speed behind Wrath cast as it ends, `RUSH_SPEED` of a full leap's: from play, "should be possible
    // to do wrath at the end of bloodrush too")
    carrySpeed(player, RUSH_SPEED, G.time + dur + HOLD + POUNCE.carry);
    // (`chains`: cast again over its own dash at a full Frenzy, it starts afresh, `Player.chainsOver`)
    player.startDash(dir, far / dur, dur, { anim: 'bloodrush', hold: HOLD, open: true, rips: rawDef.ripsThrough, parts: true, chains: true, pace: pace(BRACE / dur), step: () => {
      const p = player.pos, d = player.dash;
      if (d && player.local) rushView(d.t, d.dur, stopped);
      if (d && d.t > d.dur && !stopped) {
        // (the stop: his weight thrown onto his front foot, dust rolling on ahead of him into the view)
        stopped = true;
        const ahead = { x: p.x + dir.x * 0.9, y: 0, z: p.z + dir.z * 0.9 };
        smokePuff(ahead, { count: 6, color: DUST, alpha: 0.45, size: 0.7, sizeEnd: 2.2, speed: 2.4, life: 0.8 });
        debris(ahead, { count: 6, speed: 4 });
        if (player.local) addShake(0.16);
      }
      if (!d || d.t < BRACE || d.t > d.dur) return;
      if (!launched) {
        launched = true;
        rushWake(player, dir, () => player.dash === d && d.t <= d.dur);
        const back = { x: p.x - dir.x * 0.4, y: 0, z: p.z - dir.z * 0.4 };
        debris(back, { count: 8, speed: 4 });
        smokePuff(back, { count: 6, color: DUST, alpha: 0.5, size: 0.7, sizeEnd: 2, speed: 2.5 });
        bloodSpray({ x: p.x, y: 1.1, z: p.z }, dir, 8);
      }
      if (player.eyes) rushAtEyes(p, dir);
      const gone = (d.t - BRACE) / run * far;
      if (gone >= strode) {
        strode += STRIDE.every;
        crackDecal(p, { size: STRIDE.cracks, color: BLOOD, intensity: player.eyes ? 0.8 : 1.5, life: STRIDE.glows });
        debris(p, { count: 3, speed: 3 });
      }
      // dust thrown up behind, and a red haze of his blood streaming off him, a drop now and then falling from it
      if ((dust -= G.dt) <= 0) {
        dust = 0.04;
        smokePuff({ x: p.x - dir.x * 0.4, y: 0, z: p.z - dir.z * 0.4 }, { count: 1, color: DUST, alpha: 0.4, size: 0.5, sizeEnd: 1.6, life: 0.7, speed: 0.6 });
        scorchMark(p, { size: 1.2, life: 2, opacity: 0.35 });
        particles.smoke.spawn({
          x: p.x - dir.x * 0.3 + rand(-0.2, 0.2), y: rand(0.8, 1.5), z: p.z - dir.z * 0.3 + rand(-0.2, 0.2),
          vx: -dir.x * rand(2, 4), vy: rand(0, 0.4), vz: -dir.z * rand(2, 4),
          life: rand(0.25, 0.4), size: rand(0.2, 0.35), sizeEnd: 0.6, color: col(GORE.mist), alpha: 0.25, drag: 3,
        });
        particles.smoke.spawn({
          x: p.x + rand(-0.25, 0.25), y: rand(0.9, 1.4), z: p.z + rand(-0.25, 0.25),
          vx: -dir.x * rand(1, 3), vy: rand(0, 1), vz: -dir.z * rand(1, 3),
          life: 0.9, size: rand(0.05, 0.09), sizeEnd: 0.04, color: col(GORE.drop), alpha: 0.95, gravity: 16, drag: 0.6,
        });
      }
      hurtPropsIn(player, p.x, p.z, REACH, PROP_DAMAGE.trample, struck);
      queryFoeRadius(p.x, p.z, REACH, _bloodFoes);
      for (let i = 0; i < _bloodFoes.length; i++) {
        const e = _bloodFoes[i];
        if (!e.alive || hit.has(e) || !e.struckBy(player)) continue;
        if (Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > REACH + e.radius) continue;
        hit.add(e);
        if (evades(e, player, { kind: 'rush', x: p.x, z: p.z, way: dir, half: REACH })) continue;
        // (struck along the dash as he passes: what it kills is thrown on that way, and one that lives is thrown aside, so the line
        // is seen to open round him)
        const side = (e.pos.x - p.x) * dir.z - (e.pos.z - p.z) * dir.x < 0 ? -1 : 1;
        const push = { x: dir.x + dir.z * side * ASIDE, z: dir.z - dir.x * side * ASIDE };
        hitEnemy(e, def.damage, { by: player, skill: def, tags: def.tags, type: 'physical', knock: THROWS, push, from: p, blow: { dir, lift: 0.3 } });
        fistMark(player, e, Math.max(player.frenzy, FRENZY.slam), 1.6, side * ASIDE);
        // (blood thrown on from what he hit, along his way)
        bloodSpray({ x: e.pos.x, y: e.height * 0.6, z: e.pos.z }, dir, 34);
        sfx.punchLand(0, 1);
        if (player.local) addShake(player.eyes ? 0.22 : 0.12);
      }
      _bloodFoes.length = 0;
    } });
  },
};

export default skill;
