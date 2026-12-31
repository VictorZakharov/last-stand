// Bull Rush: a charge along the aim, its way and all it will meet shown while its key is held (`showCharge`), that sweeps up what it meets and hurls it on ahead. A brace and a push-off
// that cracks the ground, then a few huge driving strides behind the shoulder, a wedge of force leading,
// dust bursting at each footfall and streaming behind (the model's 'charge': BRACE, then the rush up to RUSH of
// it). Each foe it meets is struck once and carried before the hero to the stop (entities/carry.ts), which lands
// as a ground-shaking impact and throws them on ahead through the air, an elite or a boss driven on instead; the
// fallen in its way, its kills among them, ride before it too (`ploughOf`) and slide on as it stops. Nothing ends
// behind him or beside him, and the stop strikes nothing more. What it carries weighs on it (#397, `SkillDef.push`):
// each weight slows it and at its most it stops there; a boss is struck but never carried, and stops it. A charge that
// rammed a crowd staggers him at its stop (#560, `SkillDef.ram`). Both are his own game's to judge, as it moves him
// (combat/ram.ts).
import { bootBreaks, chargeFurrow, chargeSamples, chargeWake, heelDust, ramBurst, stopBreaks } from '../../fx/chargeBreaks';
import { airPast, airStreaks, chargeView, rushPastEyes, shieldCrash } from '../../fx/chargeEyes';
import { rockNear } from '../../fx/propRock';
import { burstThrough } from '../../fx/thrustLane';
import { Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { carryEnemy, hitEnemy } from '../damage';
import { evades } from '../../entities/evade';
import { addEffect } from '../../fx/effects';
import { scorchMark } from '../../fx/marks';
import { particles, col, smokePuff, debris } from '../../fx/particles';
import { flash } from '../../fx/lights';
import { addShake, kickFov } from '../../core/renderer';
import { sfx } from '../../core/audio';
import { rand } from '../../util';
import { sparks } from './cleave';
import { slashMesh } from './slash';
import { hurtPropsIn, PROP_DAMAGE, type Prop } from '../../world/destructible';
import { DashPreview, metAt, runOn, wayTo, type Run } from './dashPreview';
import { laneGround } from '../../fx/strikeGround';
import { groundHeight } from '../../world/ground';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import { addField } from '../../entities/corpse';
import { ploughOf, throwPloughed, touchesAny } from '../../entities/carry';
import { heftOf, loadOf, paceOf, stunOf } from '../ram';
import { yardBinds, yardDashLen } from '../../game/yardBounds';
import { queryFoeBox, queryFoeRadius } from '../../world/foeGrid';

const _rushFoes: Enemy[] = [], _eyes = new Vec3();

type Def = Needs<'damage' | 'range' | 'speed'>;
const EMBER = 0xffb46a, DUST = 0x2a241c;
const WEDGE = 1.7;
/** the charge meets what comes within this of its middle, past the foe's own size, or touches a foe it carries (m),
 *  a frame's way on ahead too (met as it was overlapped, a foe was shoved its overlap at once, 68 cm in a frame) */
const REACH = 1.1, TOUCH = 0.1;
/** seconds: the brace before it goes, the rush (at least: a long charge takes longer) and the follow-through standing after it */
const BRACE = 0.16, RUN = 0.42, HOLD = 0.42;
/** footfalls during the rush (in step with the model's 'charge' strides) */
const STRIDES = 3;
/** the way covered over the dash: nothing while it braces, a hard acceleration, flat out, and a skid into the stop */
function pace(b: number): (u: number) => number {
  const A = 0.18, C = 0.16, END = 0.35, area = A / 2 + (1 - A - C) + C * (1 + END) / 2;
  return (u) => {
    if (u <= b) return 0;
    const x = (u - b) / (1 - b);
    let d: number;
    if (x < A) d = x * x / (2 * A);
    else if (x < 1 - C) d = A / 2 + (x - A);
    else { const y = x - (1 - C); d = A / 2 + (1 - A - C) + y - (1 - END) * y * y / (2 * C); }
    return Math.min(1, d / area);
  };
}

/** the push-off: the ground cracks under the rear foot, a ring of dust and stone blasts out behind */
function launch(p: Vec3, dir: Vec3, eyes: boolean): void {
  const back = { x: p.x - dir.x * 0.4, y: 0, z: p.z - dir.z * 0.4 };
  bootBreaks(back, dir, true, eyes);
  debris({ x: back.x, y: 0, z: back.z }, { count: 10, speed: 5 });
  smokePuff(back, { count: 10, color: DUST, alpha: 0.55, size: 0.9, sizeEnd: 2.6, speed: 3, life: 1.1 });
  // (behind his boots: at his belt it lit his own back white)
  flash({ color: EMBER, intensity: 8, distance: 5, life: 0.2, pos: { x: p.x - dir.x * 1.2, y: 0.35, z: p.z - dir.z * 1.2 } });
  addShake(0.15);
  sfx.bullLaunch();
}

/** his own light as he runs, off the torn floor behind him: dark on a dark floor, he was a lump among what he drove */
function lightHim(at: Vec3, dir: Vec3): () => void {
  const spot = new Vec3();
  const follow = () => spot.set(at.x - dir.x * 1.5 + dir.z * 0.9, at.y + 1.7, at.z - dir.z * 1.5 - dir.x * 0.9);
  // (kept from the pool for as long as he runs: the torn floor's own lights took it from him)
  const slot = flash({ color: 0xffa860, intensity: 18, distance: 6, life: 0.6, hold: Infinity, follow });
  return () => {
    if (slot.follow === follow && slot.hold === Infinity) slot.hold = 0.45;
  };
}

/** a footfall at full tilt: the ground thumps, dust and grit kicked up behind */
function footfall(p: Vec3, dir: Vec3, side: number, eyes: boolean): void {
  const f = { x: p.x - dir.z * side * 0.18, y: 0, z: p.z + dir.x * side * 0.18 };
  smokePuff(f, { count: 3, color: DUST, alpha: 0.5, size: 0.5, sizeEnd: 1.6, speed: 1.6, life: 0.7 });
  debris({ x: f.x, y: 0, z: f.z }, { count: 4, speed: 3 });
  bootBreaks(f, dir, false, eyes);
  scorchMark(f, { size: 1.2, life: 2.5, opacity: 0.45 });
  sfx.bullStep(side);
}

/** the stop, `met` whether anything stood in its way */
function arrive(c: Vec3, dir: Vec3, eyes: boolean, met: boolean): void {
  // (stopped at the training yard's fence, it breaks and lights no further than the fence)
  const room = yardBinds() ? yardDashLen(c.x, c.z, dir.x, dir.z, 0) : Infinity, lit = Math.min(1.9, room);
  stopBreaks(c, dir, eyes, room);
  if (eyes && met) shieldCrash(c, dir);
  const ahead = { x: c.x + dir.x * 0.8, z: c.z + dir.z * 0.8 };
  debris({ x: ahead.x, y: 0, z: ahead.z }, { count: 16, speed: 6 });
  smokePuff(c, { count: 8, color: DUST, size: 1, sizeEnd: 2.6, speed: 2.5 });
  flash({ color: EMBER, intensity: 20, distance: 8, life: 0.35, pos: { x: c.x + dir.x * lit, y: 0.7, z: c.z + dir.z * lit } });
  rockNear({ x: c.x + dir.x * lit, z: c.z + dir.z * lit }, 4);
  addShake(0.35);
  sfx.bullLand();
}

const preview = new DashPreview('bullRush');
/** how finely the charge is run through ahead of itself (m) */
const AHEAD = 0.1;

/** How far a charge along `way` gets of `most` (m) and whom it meets: each it would carry slows it as it will, and a boss or its
 *  whole load stops it. */
function runAhead(player: Player, def: Def, way: { x: number; z: number }, course: Run): { far: number; met: Enemy[] } {
  const { far: most } = course, from = player.pos, met: Enemy[] = [], riding: Enemy[] = [], near: Enemy[] = [];
  queryFoeRadius(from.x, from.z, most + REACH, near);
  const across = (foe: Enemy): number => (foe.pos.x - from.x) * way.z - (foe.pos.z - from.z) * way.x;
  const along = (foe: Enemy): number => (foe.pos.x - from.x) * way.x + (foe.pos.z - from.z) * way.z;
  let left = near.filter((foe) => foe.alive && !foe.spawning && foe.struckBy(player));
  let far = 0, carried = 0, pace = 1;
  for (let run = 0; run < most && pace > 0; run += AHEAD) {
    far = Math.min(most, far + AHEAD * pace);
    const at = course.at(far);
    // (one those it carries before it run into is met too)
    const front = far + player.radius + 0.6;
    const now = left.filter((foe) => metAt(foe, at, REACH) || riding.some((one) => Math.abs(across(one) - across(foe)) < one.radius + foe.radius
      && Math.abs(along(foe) - front - one.radius) < one.radius + foe.radius));
    if (!now.length) continue;
    left = left.filter((foe) => !now.includes(foe));
    for (const foe of now) {
      met.push(foe);
      if (foe.boss) pace = 0;
      // A rival takes a shove but never rides the charge (Rival.carry).
      else if (!foe.def.dummy && !foe.standIn) {
        riding.push(foe);
        if (def.ram) carried += heftOf(def.ram, foe, false);
      }
    }
    if (pace > 0 && def.push) pace = paceOf(def.push, loadOf(def.push, carried, player.stats.damagePct));
  }
  return { far, met };
}

/** The way he would charge for the aim at `target`, as far as it will get, and everyone it will meet. */
function showCharge(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) { preview.show(player, def, null, dt); return; }
  const from = { x: player.pos.x, z: player.pos.z }, way = wayTo(player, target);
  const room = yardBinds() ? yardDashLen(from.x, from.z, way.x, way.z) : Infinity;
  const run = runOn(player, way, Math.min(room, def.range)), { far, met } = runAhead(player, def, way, run);
  const lane = run.to(far), end = run.at(far);
  preview.show(player, def, {
    ground: laneGround({ from, way: lane.way, far: Math.max(1, lane.far), half: REACH * 0.8 }),
    struck: met,
    at: { x: end.x, y: groundHeight(end.x, end.z) + 1.1, z: end.z },
  }, dt);
}

const skill: InstantSkill = {
  anim: null,
  aim: (player, def, target, dt) => showCharge(player, def as Def, target, dt),
  dashes: true,
  hits: (def) => [{ per: 'foe', base: (def as Def).damage, type: 'physical', note: 'each foe it meets, once' }],
  warm: () => [slashMesh(WEDGE, 0.55, 0xffffff, true).mesh, ...chargeSamples(), airStreaks()],
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const dir = new Vec3(target.x - player.pos.x, 0, target.z - player.pos.z);
    // aiming at your own feet still charges the full distance, the way you face
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    dir.normalize();
    const hit = new Set<Enemy>(), struck = new Set<Prop>();
    const tear = chargeFurrow(player.pos, dir, player.eyes);
    let dust = 0, scrape = 0, arrived = false, launched = false, steps = 0;
    // (the weight of the foes it met, which stuns him at its stop past the skill's least; of the living it carries,
    // which slows it; and whether a boss has stopped it)
    let weight = 0, carried = 0, blocked = false;
    // (gathering for it: dust stirs round the feet)
    smokePuff(player.pos, { count: 4, color: DUST, alpha: 0.4, size: 0.6, sizeEnd: 1.6, speed: 1.2 });

    let unlit = () => {};

    // the wedge of force in front of the charge
    const wedge = import.meta.env?.FIGHT_SERVER ? null : slashMesh(WEDGE, 0.55, EMBER, true);
    if (wedge) {
      wedge.mesh.scale.setScalar(1.25);
      G.scene.add(wedge.mesh);
    }

    const run = Math.max(RUN, def.range / def.speed), dur = BRACE + run;
    sfx.bullRush(BRACE, run);
    // (the fallen in its way driven on before it while it runs, from the push-off to the stop)
    let myDash: typeof player.dash = null;
    const running = () => player.dash === myDash && myDash !== null && myDash.t >= BRACE && myDash.t < myDash.dur;
    const calm = addField(ploughOf(player, dir, running));
    // (open: his other skills cast as it runs and as it holds, a strike charged before it landing in its run)
    player.startDash(dir, def.range / dur, dur, { hold: HOLD, open: true, rips: rawDef.ripsThrough, pace: pace(BRACE / dur), step: () => {
      const p = player.pos, d = player.dash;
      if (d && player.local && player.eyes) chargeView(d.t, BRACE, run, STRIDES);
      if (arrived || !d) return;
      if (d.t < BRACE) return;
      if (!import.meta.env?.FIGHT_SERVER) {
        if (!launched) { launched = true; launch(p.clone(), dir, player.eyes); if (!player.eyes) unlit = lightHim(player.obj.position, dir); if (player.local) addShake(0.2); }
        // each stride lands hard (the last is the skid's)
        const at = Math.floor(((d.t - BRACE) / run) * STRIDES);
        if (at > steps && at < STRIDES) { steps = at; footfall(p.clone(), dir, steps % 2 ? 1 : -1, player.eyes); if (player.local) addShake(0.06); }
        // through the eyes: the view widens with the speed, and streaks of air rush at it from ahead (the
        // ones round the body start inside the camera, where particles fade out)
        const eyes = player.eyes;
        if (player.local) kickFov(9);
        // dust kicked up and a scorched skid behind; streaks of air rush past
        if ((dust -= G.dt) <= 0) { dust = eyes ? 0.028 : 0.014; if (eyes) rushPastEyes(p, dir); else chargeWake(p, dir); }
        tear(p);
        // sparks streaming off the leading shoulder and the wedge
        for (let i = 0; i < 2; i++) particles.glow.spawn({
          x: p.x + dir.x * 0.5 + rand(-0.25, 0.25), y: rand(1.1, 1.5), z: p.z + dir.z * 0.5 + rand(-0.25, 0.25), vx: -dir.x * rand(4, 8) + rand(-1, 1), vy: rand(0, 1.5), vz: -dir.z * rand(4, 8) + rand(-1, 1),
          life: rand(0.2, 0.35), size: rand(0.03, 0.05), sizeEnd: 0, color: col(0xffd090, 2), colorEnd: col(0xa03010, 0.2),
        });
        if ((scrape -= G.dt) <= 0) { scrape = 0.09; scorchMark(p, { size: 1.8, life: 2.5, opacity: 0.5 }); }
        for (let i = 0; i < 4; i++) {
          const side = rand(-0.6, 0.6), up = rand(0.3, 1.8);
          particles.glow.spawn({
            x: p.x - dir.z * side + dir.x * 0.8, y: up, z: p.z + dir.x * side + dir.z * 0.8, vx: -dir.x * rand(10, 16), vz: -dir.z * rand(10, 16),
            life: rand(0.08, 0.16), size: rand(0.03, 0.06), sizeEnd: 0, color: col(0xffe0b0, 1.6), colorEnd: col(0x803010, 0.2),
          });
        }
      }
      hurtPropsIn(player, p.x, p.z, REACH, PROP_DAMAGE.trample, struck);
      // (a foe the ones it carries run into is met too: carried on with them, not shoved aside off them)
      const touch = TOUCH + Math.hypot(player.vel.x, player.vel.z) * G.dt;
      let minX = p.x - REACH, maxX = p.x + REACH, minZ = p.z - REACH, maxZ = p.z + REACH;
      const riding: Enemy[] = [];
      for (let i = 0; i < G.enemies.length; i++) {
        const e = G.enemies[i];
        if (e.carried?.by !== player) continue;
        riding.push(e);
        // (one scooped up before him has its heels off the ground)
        const side = Math.abs((e.pos.x - p.x) * dir.z - (e.pos.z - p.z) * dir.x);
        if (!import.meta.env?.FIGHT_SERVER && side > e.radius && Math.random() < G.dt * (player.eyes ? 22 : 40)) heelDust(e.pos, dir);
        const pad = e.radius + touch;
        if (e.pos.x - pad < minX) minX = e.pos.x - pad;
        if (e.pos.x + pad > maxX) maxX = e.pos.x + pad;
        if (e.pos.z - pad < minZ) minZ = e.pos.z - pad;
        if (e.pos.z + pad > maxZ) maxZ = e.pos.z + pad;
      }
      queryFoeBox(minX, minZ, maxX, maxZ, _rushFoes);
      for (let i = 0; i < _rushFoes.length; i++) {
        const e = _rushFoes[i];
        if (!e.alive || hit.has(e) || !e.struckBy(player)) continue;
        const near = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) <= REACH + e.radius;
        if (!near && !touchesAny(e, riding, touch)) continue;
        hit.add(e);
        if (evades(e, player, { kind: 'rush', x: p.x, z: p.z, way: dir, half: REACH })) continue;
        // (struck through its middle along the charge: a kill thrown on ahead, its body carried on by the field, and
        // a foe it leaves standing carried before it to the stop)
        hitEnemy(e, def.damage, { by: player, skill: def, tags: def.tags, type: 'physical', from: p, blow: { dir, lift: 0.3 } });
        e.struckAt = G.time;
        // (a boss stands: struck, never carried or shoved, and the charge stops at it)
        if (e.boss) blocked = true;
        else carryEnemy(e, player, dir, Math.max(0, d.dur - d.t));
        if (def.ram) weight += heftOf(def.ram, e, !e.alive);
        // (what rides before it now: not a kill, a boss, a training dummy, nor a partner's copy it never carried)
        if (def.ram && e.carried?.by === player) carried += heftOf(def.ram, e, false);
        sparks(e.pos.x, e.height * 0.5, e.pos.z, 0xffc080, 16);
        burstThrough(new Vec3(e.pos.x, player.obj.position.y + e.height * 0.55, e.pos.z), dir, 1.2);
        if (!player.eyes) ramBurst(new Vec3(e.pos.x, player.obj.position.y + e.height * 0.6, e.pos.z), dir);
        debris(e.pos, { count: 6, speed: 5 });
        addShake(0.2);
        // (before his own eyes the first of them is met by the shield: sparks off it, and it's driven back at him)
        if (player.eyes && hit.size === 1) {
          shieldCrash(p, dir, 1.6, def.range / run);
          player.lastBlock = G.time;
        }
        sfx.bullHit();
      }
      _rushFoes.length = 0;
      // (its load slows it from its own pace, and at its most, or at a boss, it stops where it is: his own game's)
      if (def.push && player.driven && d.t < d.dur) {
        const pace = blocked ? 0 : paceOf(def.push, loadOf(def.push, carried, player.stats.damagePct));
        if (pace <= 0) player.haltDash();
        else {
          d.vx = full.x * pace;
          d.vz = full.z * pace;
        }
      }
      if (d && d.t >= d.dur) {
        arrived = true;
        arrive(p.clone(), dir, player.eyes, hit.size > 0);
        throwPloughed(player, dir);
        // (his own game judges the stun and tells the partners': on theirs the foes it met are their own copies)
        if (def.ram && player.driven) player.stun(stunOf(def.ram, weight));
      }
    } });
    myDash = player.dash;
    if (player.eyes) airPast(() => _eyes.copy(player.obj.position).setY(player.obj.position.y + player.model.height * 0.92), dir, running);
    // (its own speed, which its load takes shares of)
    const full = { x: myDash?.vx ?? 0, z: myDash?.vz ?? 0 };
    if (!wedge) return;
    let t = 0;
    addEffect({
      update(dt) {
        t += dt;
        const on = player.dash === myDash && myDash !== null && myDash.t < myDash.dur && myDash.t >= BRACE;
        const p = player.pos;
        wedge.mesh.position.set(p.x + dir.x * 0.3, player.obj.position.y + 0.9, p.z + dir.z * 0.3);
        wedge.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        wedge.mat.uniforms.uFade.value = (on ? Math.min(1, (t - BRACE) / 0.06) : 0) * (0.6 + Math.random() * 0.2);
        return on || (myDash !== null && player.dash === myDash && myDash.t < BRACE);
      },
      dispose() { G.scene.remove(wedge.mesh); wedge.dispose(); calm(); unlit(); },
    });
  },
};

export default skill;
