// Moonleap (Kenneth's): the ranger springs into a long, slow leap across the field, as though the ground had the moon's
// pull, and floats there for seconds while the fight goes on under her at its own pace. Only she is slowed (her body's
// time, `aloftSlow`), and the slow air gives her time: her bow draws faster aloft (`aloftHaste`), and each Nockshot she
// looses at a foe her aim is on or near becomes a moon arrow that finds its head (a headshot, always a critical hit; a
// boss only takes a sharper chance of one), a mark shown over that head meanwhile. She lands only where she could
// stand: inside the arena, on no prop. Held, a ring shows where; let go, she leaps. While she floats a foe's blows,
// slams, splashes and pools miss her (aimed at the ground she left); a bolt still flies at her (combat/aloft.ts).
// Every game shows it; the leap's cast and each moon arrow's loose are replayed on the partners' games as the bow's are
// (`cast`, `fire`), and the damage is her own game's (`hitEnemy`'s `by`).
import {
  AdditiveBlending, CanvasTexture, Color, Geometry, Mesh, Node, SRGBColorSpace, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { G } from '../../state';
import { hitEnemy } from '../damage';
import { aloftOf, setAloft, takeShotsAloft } from '../aloft';
import { addEffect, shockwave } from '../../fx/effects';
import { scorchMark } from '../../fx/marks';
import { burst, col, debris, particles, smokePuff } from '../../fx/particles';
import { additive, nearGlow } from '../../core/materials';
import { addShake, kickFov, soarView } from '../../core/renderer';
import { moonleapSounds, MOON_CLIP_FAULTS, wantMoonClips } from '../../core/sounds/moonleap';
import { sfx } from '../../core/audio';
import { floorPatch, lay } from '../../fx/floorPatch';
import { groundHeight } from '../../world/arena';
import { inObstacle } from '../../world/collision';
import { queryFoeRadius } from '../../world/foeGrid';
import { yardAimBlocked } from '../../game/yardBounds';
import { reducedMotion } from '../../ui/kit/motion';
import { arrowGeometry } from '../../entities/models/bow';
import { LEAP_AIR } from '../../entities/models/rangerLeap';
import { arrowBlow, arrowMat, intoFoe, loosing, reloadSound, streakGeo, FWD, type BowDef } from './ranger';
import { Readiness } from './readiness';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';
import type { SkillDef } from '../../types';
import type { InstantSkill, Needs } from './types';

type Def = Needs<'range' | 'duration' | 'missiles'>;

/**
 * The leap's tuning. `high`: its top over the floor (m; with 4 s in the air, a pull of 3.25 m/s², a third of the
 * world's: the moon's is a sixth, and at that the top was 13 m, out of the top view's frame). `haste`: her draw and
 * reload sped by it aloft (a Nockshot drawn to full and reloaded in 0.7 s, so about 6 in a leap, its `missiles`).
 * `slow`: her own body's time aloft (the cloth, the hair, the legs' ease: the slow motion). `markReach`: a foe within this of the aim's point is the one meant (m), where the
 * aim isn't on a body. `reach`: the furthest foe a moon arrow will seek (m). `speed`: a moon arrow's (m/s, slower
 * than a full Nockshot's 60, so it's seen to turn onto the head). `bossSharp`: the critical chance a boss's head
 * gives a moon arrow in place of a headshot's sure critical (points).
 */
export const MOONLEAP = { high: 6.5, haste: 2, slow: 0.6, markReach: 2.5, reach: 32, speed: 36, bossSharp: 50 };

/** her light aloft: pale moonlight, a cold blue under it */
const MOON = 0xdcecff, DEEP = 0x5f86d8, DUST = 0x2a241c, EARTH = 0xd8c8a8;
/** how far along the way the landing is searched back from the aim for a spot she could stand on (m) */
const SEARCH_STEP = 0.2;
/** the ring where she'll land (m) */
const RING_R = 0.7;

/**
 * Where she lands for an aim at `target`: towards the aim as far as it or her reach, inside the arena, and back along
 * the way to the first spot no prop stands on (where she stands at worst: a leap straight up).
 */
export function moonLanding(from: Vec3, radius: number, range: number, target: Vec3): Vec3 {
  const way = new Vec3(target.x - from.x, 0, target.z - from.z);
  const reach = Math.min(range, way.length());
  if (reach > 1e-3) way.divideScalar(way.length());
  const edge = G.arena.radius - radius - 0.1, spot = new Vec3();
  for (let d = reach; d > 0; d -= SEARCH_STEP) {
    spot.set(from.x + way.x * d, 0, from.z + way.z * d);
    if (Math.hypot(spot.x, spot.z) <= edge && !inObstacle(spot, radius + 0.05)) return spot;
  }
  return spot.set(from.x, 0, from.z);
}

const _foes: Enemy[] = [];
const markable = (player: Player, e: Enemy): boolean =>
  e.alive && !e.spawning && !e.ally && e.struckBy(player) && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) <= MOONLEAP.reach;

/**
 * The foe a moon arrow loosed at `target` seeks: the one whose body the aim is on (her own game's, `aimFoe`), else
 * the nearest the aim's point within `markReach`, its body's edge. Judged from the point alone on a partner's game,
 * which is given the same point: each seeks the same foe.
 */
export function moonQuarry(player: Player, target: Vec3): Enemy | null {
  const on = player.local ? player.aimFoe : null;
  if (on && markable(player, on)) return on;
  let best: Enemy | null = null, bd = MOONLEAP.markReach;
  queryFoeRadius(target.x, target.z, MOONLEAP.markReach + 2, _foes);
  for (let i = 0; i < _foes.length; i++) {
    const e = _foes[i];
    if (!markable(player, e)) continue;
    const d = Math.hypot(e.pos.x - target.x, e.pos.z - target.z) - e.radius;
    if (d < bd) { bd = d; best = e; }
  }
  _foes.length = 0;
  return best;
}

/** Where `e`'s head is now, into `out`: its head joint as drawn, or over its body where it has no rig of its own. */
export function headOf(e: Enemy, out: Vec3): Vec3 {
  const head = e.hasRig ? e.model.joints?.head ?? e.model.head : null;
  if (head) return head.getWorldPosition(out);
  return out.set(e.pos.x, e.obj.position.y + Math.max(0.5, e.height * 0.88), e.pos.z);
}

// ---- the headshot mark over the foe a moon arrow would seek (her own screen's alone) ----

/** a crescent moon cradling a ring with a dot: "this head", read at a glance, unlike Quarry Mark's notched ring */
let markTex: CanvasTexture | null = null;
function markArt(): CanvasTexture {
  if (markTex) return markTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  // (the crescent: a disc with a smaller one taken out of its top)
  g.beginPath(); g.arc(64, 70, 50, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(64, 52, 46, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  // (the ring over it and its middle)
  g.lineWidth = 7; g.beginPath(); g.arc(64, 54, 24, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(64, 54, 6, 0, Math.PI * 2); g.fill();
  markTex = new CanvasTexture(c); markTex.colorSpace = SRGBColorSpace;
  return markTex;
}
const planeGeo = shapes.plane(1, 1);
const markMat = () => nearGlow(new UnlitMaterial({ map: markArt(), color: new Color(MOON).multiplyScalar(1.5), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));

interface Mark { mesh: Mesh; mat: UnlitMaterial; on: Enemy | null; fade: number; t: number; heard: Enemy | null }
let mark: Mark | null = null;
const _head = new Vec3();

function markFor(): Mark {
  if (mark) return mark;
  const mat = markMat(), mesh = new Mesh(planeGeo, mat);
  mesh.frustumCulled = false; mesh.name = 'moonleap-mark'; mesh.visible = false;
  G.scene.add(mesh);
  mark = { mesh, mat, on: null, fade: 0, t: 0, heard: null };
  return mark;
}

/** The mark over the foe her moon arrow would seek now (none: faded out), its arrows left read off `aloft`. */
function showMark(player: Player, foe: Enemy | null, dt: number): void {
  const m = markFor();
  if (foe) m.on = foe;
  // (heard once as it settles on a new head, not every frame it shows)
  if (foe && (m.heard !== foe || MOON_CLIP_FAULTS.markEvery)) moonleapSounds.mark();
  m.heard = foe;
  // (faded in and out, never a flash; on a new foe it moves there at once)
  m.fade = foe ? Math.min(1, m.fade + dt * 8) : Math.max(0, m.fade - dt * 5);
  m.t += dt;
  const q = m.on;
  m.mesh.visible = m.fade > 0.01 && !!q;
  if (!q || !m.mesh.visible) return;
  headOf(q, _head);
  m.mesh.position.set(_head.x, _head.y + 0.55, _head.z);
  m.mesh.quaternion.copy(G.camera.quaternion);
  // (a slow breath, well under a pulse a second; none with reduced motion)
  const breath = reducedMotion() ? 0 : 0.05 * Math.sin(m.t * 3);
  m.mesh.scale.setScalar(0.62 + breath);
  m.mat.opacity = m.fade * 0.95;
  m.mesh.userData.foe = q;
}

function hideMark(): void {
  if (!mark) return;
  mark.on = null; mark.heard = null; mark.fade = 0; mark.mesh.visible = false;
}

// ---- the moon arrow ----

const moonStreakMat = nearGlow(new UnlitMaterial({ color: new Color(MOON).multiplyScalar(2.4), vertexColors: true, transparent: true, opacity: 1, blending: AdditiveBlending, depthWrite: false }));
/** how long its streak is at most (m), and how long it fades once the arrow is in (s) */
const TRACE = 9, TRACE_FADE = 0.35;
const _to = new Vec3(), _want = new Vec3();

/**
 * A moon arrow off the bow at `origin`, seeking `foe`'s head: it leaves on the bow's own heading and turns onto the
 * head as it goes (harder the longer it flies, so it always arrives), as fast as `MOONLEAP.speed`, a streak of
 * moonlight behind it. It strikes as it reaches the head: a headshot, or for a boss a sharper chance of a critical.
 */
function moonArrow(player: Player, def: BowDef, foe: Enemy, origin: Vec3, yaw: number, pitch: number, damage: number, knock: number): void {
  const arrow = new Mesh(arrowGeometry(), arrowMat), trace = new Mesh(streakGeo, moonStreakMat);
  arrow.frustumCulled = trace.frustumCulled = false;
  G.scene.add(arrow, trace);
  const pos = origin.clone(), from = origin.clone();
  const vel = new Vec3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(MOONLEAP.speed);
  let t = 0, gone = -1;
  addEffect({
    update(dt) {
      t += dt;
      if (gone >= 0) {
        gone += dt;
        trace.scale.z *= Math.max(0, 1 - dt / TRACE_FADE * 3);
        return gone < TRACE_FADE;
      }
      headOf(foe, _to);
      const step = MOONLEAP.speed * dt, left = _want.copy(_to).sub(pos).length();
      // (turning onto the head: a share a second that grows as it flies, all of it by 0.35 s)
      const turn = Math.min(1, dt * (4 + t * 30));
      if (left > 1e-4) vel.lerp(_want.divideScalar(left).multiplyScalar(MOONLEAP.speed), t > 0.35 ? 1 : turn).setLength(MOONLEAP.speed);
      if (left <= step + 0.15 || t > 1.6 || !foe.alive) {
        pos.copy(_to);
        land();
        gone = 0;
        arrow.visible = false;
        return true;
      }
      pos.addScaledVector(vel, dt);
      arrow.position.copy(pos);
      arrow.quaternion.setFromUnitVectors(FWD, _want.copy(vel).normalize());
      trace.position.copy(pos);
      trace.quaternion.copy(arrow.quaternion);
      trace.scale.set(1.3, 1.3, Math.min(TRACE, pos.distanceTo(from)));
      return true;
    },
    dispose() { G.scene.remove(arrow, trace); },
  });
  function land(): void {
    if (!foe.alive) return;
    const boss = !!foe.boss;
    hitEnemy(foe, damage, {
      by: player, skill: def, tags: def.tags, type: 'physical', knock,
      head: !boss, sharp: boss ? MOONLEAP.bossSharp : undefined, at: pos,
      from: { x: pos.x - vel.x, z: pos.z - vel.z }, flight: vel, blow: arrowBlow(foe, pos, vel, 1.1),
    });
    intoFoe(foe, pos, vel);
    burst(pos, { count: 10, color: MOON, colorEnd: DEEP, speed: 2.4, up: 0.6, life: 0.3, size: 0.08, gravity: 1 });
    // (the headshot's impact on the frame the hit is dealt; a boss's head takes no headshot, its hit a Nockshot's)
    if (boss) sfx.arrowHit(1.2); else moonleapSounds.headshot();
  }
}

/** A Nockshot loosed aloft at a foe as a moon arrow, while she has one left this leap: true when it was. */
takeShotsAloft((player: Player, rawDef: SkillDef, target: Vec3, power: number): boolean => {
  if (rawDef.impl !== 'nockShot') return false;
  const aloft = aloftOf(player);
  if (!aloft || aloft.arrows <= 0) return false;
  const foe = moonQuarry(player, target);
  if (!foe) return false;
  aloft.arrows--;
  const def = rawDef as BowDef, from = loosing(player, def, target, power);
  const damage = def.damage * from.pull ** (def.drawCurve ?? 2), knock = (def.knock ?? 0) * from.pull;
  moonArrow(player, def, foe, from.origin, from.yaw, from.pitch, damage, knock);
  moonleapSounds.loose(from.pull);
  reloadSound(player, def.castTime);
  return true;
});

// ---- the leap ----

/** The spring off the ground: the dust kicked out round her feet and a soft ring. */
function springOff(at: Vec3): void {
  shockwave(at, { color: EARTH, intensity: 0.9, from: 0.2, to: 2, life: 0.4 });
  smokePuff({ x: at.x, y: 0, z: at.z }, { count: 9, color: DUST, alpha: 0.45, size: 0.7, sizeEnd: 2.2, speed: 2, life: 1.2 });
  debris({ x: at.x, y: 0, z: at.z }, { count: 6, speed: 3.5 });
}

/** Her way through the air at `high` m: a few motes of moonlight left drifting behind her, slowly, as she floats. */
function moonTrail(player: Player, high: number, dir: Vec3): void {
  if (player.eyes) return;
  const p = player.pos, y = player.obj.position.y + high;
  for (let i = 0; i < 2; i++) {
    particles.glow.spawn({
      x: p.x + (Math.random() - 0.5) * 0.5 - dir.x * 0.3, y: y + 0.4 + Math.random() * 1.2, z: p.z + (Math.random() - 0.5) * 0.5 - dir.z * 0.3,
      vx: -dir.x * 0.4, vy: -0.1, vz: -dir.z * 0.4, life: 0.7 + Math.random() * 0.5, size: 0.05 + Math.random() * 0.05, sizeEnd: 0,
      color: col(MOON, 1.4), colorEnd: col(DEEP, 0.2), gravity: 0, drag: 1,
    });
  }
}

/** The landing from on high: a ring of dust thrown out round her, the floor marked, the earth's thud. */
function comeDown(at: Vec3): void {
  shockwave(at, { color: EARTH, intensity: 1.4, from: 0.2, to: 3.4, life: 0.45 });
  shockwave(at, { color: MOON, intensity: 0.7, from: 0.15, to: 1.8, life: 0.3 });
  smokePuff(at, { count: 16, color: DUST, alpha: 0.55, size: 0.9, sizeEnd: 2.8, speed: 3.4, life: 1.3 });
  debris({ x: at.x, y: 0, z: at.z }, { count: 14, speed: 5 });
  scorchMark(at, { size: 2.6, life: 3, opacity: 0.35 });
}

/** The landing preview: a ring and a faint disc of moonlight where she'd land, red while letting go would cast
 *  nothing (`Readiness`). */
interface Preview { ring: Mesh; ringG: Geometry; disc: Mesh; discG: Geometry; ringMat: UnlitMaterial; discMat: UnlitMaterial; ready: Readiness }
let preview: Preview | null = null;
const ringGeo = () => floorPatch(0.8, 1, 1, 48);
const discGeo = () => floorPatch(0, 1, 1, 32);
const _moon = new Color(MOON);

function previewFor(): Preview {
  if (preview) return preview;
  const ringG = ringGeo(), discG = discGeo(), ringMat = additive(MOON, 1.5, 0.85), discMat = additive(MOON, 0.9, 0.16);
  const ring = new Mesh(ringG, ringMat), disc = new Mesh(discG, discMat);
  ring.frustumCulled = disc.frustumCulled = false;
  ring.name = 'moonleap-preview'; disc.name = 'moonleap-preview-disc';
  G.scene.add(ring, disc);
  preview = { ring, ringG, disc, discG, ringMat, discMat, ready: new Readiness('moonleap') };
  return preview;
}

function showLanding(player: Player, def: Def, target: Vec3 | null, dt: number): void {
  if (!target) {
    if (!preview) return;
    preview.ring.visible = preview.disc.visible = false;
    preview.ready.hide(dt);
    return;
  }
  const p = previewFor(), at = moonLanding(player.pos, player.radius, def.range, target);
  p.ring.visible = p.disc.visible = true;
  p.ready.show(player, def, { x: at.x, y: groundHeight(at.x, at.z) + 1, z: at.z }, dt, yardAimBlocked(target.x, target.z));
  p.ready.tint(p.ringMat.color, _moon, 1.5); p.ready.tint(p.discMat.color, _moon, 0.9);
  for (const [mesh, g] of [[p.ring, p.ringG], [p.disc, p.discG]] as const) {
    mesh.position.set(at.x, 0, at.z);
    mesh.scale.set(RING_R, 1, RING_R);
    lay(g, at.x, at.z, 0.05, RING_R);
  }
}

const skill: InstantSkill = {
  anim: 'moonleap',
  dashes: true,
  warm: (): Node[] => [
    new Mesh(planeGeo, markMat()), new Mesh(streakGeo, moonStreakMat),
    new Mesh(ringGeo(), additive(MOON, 1.5, 0.85)), new Mesh(discGeo(), additive(MOON, 0.9, 0.16)),
  ],
  aim: (player, def, target, dt) => { wantMoonClips(); showLanding(player, def as Def, target, dt); },
  // (the yard's fence holds leaps: aimed outside it, nothing casts, red as any invalid aim)
  canCast: (_player, _def, target) => !yardAimBlocked(target.x, target.z),
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const from = player.pos.clone(), to = moonLanding(from, player.radius, def.range, target);
    const dir = new Vec3(to.x - from.x, 0, to.z - from.z), dist = dir.length();
    // (straight up where she stands: she comes down where she was, facing as she was)
    if (dist > 1e-3) dir.divideScalar(dist); else dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    const dur = def.duration, calm = reducedMotion();
    springOff(from);
    wantMoonClips();
    const stopFloat = moonleapSounds.rise(dur);
    const aloft = { until: G.time + dur, haste: MOONLEAP.haste, slow: MOONLEAP.slow, arrows: def.missiles };
    setAloft(player, aloft);
    let down = false;
    player.startDash(dir, dist / dur, dur, {
      anim: 'moonleap', hold: dur * (1 / LEAP_AIR - 1), lift: MOONLEAP.high, open: true, through: true, rips: true,
      step: () => {
        const d = player.dash;
        if (!d) return;
        const k = Math.min(1, d.t / d.dur), high = d.lift * 4 * k * (1 - k);
        if (d.t < d.dur) {
          moonTrail(player, high, dir);
          if (player.local) {
            // (the camera carried up with her, pulled out and tipped down to show the field under her; half as far and
            // with no widening with reduced motion)
            const pull = Math.sin(Math.PI * k) * (calm ? 0.25 : 0.5);
            soarView(high, pull);
            if (!calm) kickFov(6 * Math.sin(Math.PI * k));
            showMark(player, aloftOf(player) === aloft && aloft.arrows > 0 ? moonQuarry(player, player.aim) : null, G.dt);
          }
          return;
        }
        if (down) return;
        down = true;
        setAloft(player, null);
        if (player.local) { hideMark(); addShake(calm ? 0.12 : 0.3); }
        comeDown(player.pos.clone());
        stopFloat?.();
        moonleapSounds.land();
      },
    });
    // (cut short, a run reset or a fall: down at once, the mark gone)
    const mine = player.dash;
    addEffect({
      update() { return player.dash === mine; },
      dispose() {
        stopFloat?.();
        if (aloftOf(player) === aloft) setAloft(player, null);
        if (player.local) hideMark();
      },
    });
  },
};

export default skill;
