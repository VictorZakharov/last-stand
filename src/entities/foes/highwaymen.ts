// The Last Wagon. The quest owns aggro, the cargo and the consequence of a blow.
import { Vec3 } from '../../engine/api/index.ts';
import { sfx } from '../../core/audio';
import { FRIENDLY_FIRE } from '../../data/balance';
import { foesFire } from '../../combat/foeFire';
import { borrowProjectileMesh, spawnProjectile } from '../../combat/projectiles';
import { hurtPlayer } from '../../combat/damage';
import { burst, col, debris, particles } from '../../fx/particles';
import { arrowMat } from '../../fx/stuckArrows';
import { lineClear } from '../../world/navigation';
import { hasFoeInLine } from '../../world/foeGrid';
import { groundHeight } from '../../world/ground';
import { foeAI, foeFx, foeModelSteps } from '../foeKit';
import { AI, chase, enemyById, fx, seek, strayHit } from '../enemyAI';
import type { Enemy } from '../enemy';
import { ARROW, arrowGeometry } from '../models/bow';
import { highwaymanSteps } from '../models/highwaymen';
import { pressAttack } from './pressAttack';
import { raidCargo } from './raidCargo';

export { setRaidTarget } from './raidCargo';

foeModelSteps({ brigand: () => highwaymanSteps(false), outlaw: () => highwaymanSteps(true) });

function raid(e: Enemy, dt: number): void {
  if (!raidCargo(e, seek, splitBoards) && !pressAttack(e, seek, lineClear, fx)) AI.melee(e, dt);
}

function splitBoards(x: number, z: number): void {
  fx('roadBoards', x, z);
}

// In the open, fire a pair. Each arrow has its own fetch, draw and recovery. The
// second anticipates a running hero, but cannot follow a dodge after full draw.
const PAIR_FROM = 6, COMMIT = 0.18;
function clear(e: Enemy, x: number, z: number): boolean {
  const r = e.def.projectile!.radius;
  return lineClear(e.pos.x, e.pos.z, x, z, r, e.worldY + 1.1 - r);
}

function occupied(e: Enemy, x: number, z: number): boolean {
  return foesFire() && hasFoeInLine(e, x, z, e.def.projectile!.radius + FRIENDLY_FIRE.clear);
}

function highwayBow(e: Enemy, dt: number): void {
  const p = e.target!, d = e.def, b = e.brain, { dx, dz, dist } = e.toPlayer();
  const { x, z } = p.pos;
  b.strafe ??= e.id % 2 ? -1 : 1;
  if (e.action) {
    const t = e.action.t;
    if (t >= d.windup - COMMIT && t < d.windup) return;
    if (b.followUp && t < d.windup) {
      // Don't lead a dash into the trees. A running target can bait the
      // prediction and reverse course as the draw hand comes to the cheek.
      const lead = Math.min(dist / d.projectile!.speed + COMMIT, 2.6 / Math.max(0.1, Math.hypot(p.vel.x, p.vel.z)));
      const ax = x + p.vel.x * lead, az = z + p.vel.z * lead;
      if (clear(e, ax, az) && !occupied(e, ax, az)) {
        e.faceTo(ax, az);
        return;
      }
    }
    e.faceTo(x, z);
    return;
  }
  e.faceTo(x, z);
  const sight = dist <= d.range && clear(e, x, z);
  const blocked = sight && occupied(e, x, z);
  const lined = e.inFront(x, z, 0.4);
  const dur = d.windup + d.recover;
  if (b.followUp && (!sight || blocked || !lined || dist < PAIR_FROM)) {
    b.followUp = 0;
    e.cd = Math.max(e.cd, d.cooldown - dur);
  }
  b.asideT = blocked ? (b.asideT ?? 0) + dt : 0;
  if (b.asideT > FRIENDLY_FIRE.reposition) { b.strafe *= -1; b.asideT = 0; }
  if (!sight) { chase(e); return; }
  if (blocked || e.cd > 0 || !lined) {
    // Peel away diagonally when pressed. At range move across the hero's
    // aim, edging in a little to avoid oscillating across the range limit.
    const away = dist < d.keepAway! ? -1.3 : dist > d.range - 1.5 ? 0.55 : 0;
    seek(e, dx * away - dz * b.strafe, dz * away + dx * b.strafe,
      dist * Math.hypot(away, 1), blocked || away < 0 ? 0.76 : 0.54);
    return;
  }
  const second = !!b.followUp;
  if (second) fx('roadNock');
  e.cd = second ? 2 * d.cooldown - dur : d.cooldown;
  e.startAction('attack', dur, [[(d.windup - COMMIT) / dur, () => fx('roadFlint', e.id)], [d.windup / dur, () => {
    const at = e.model.tip!.getWorldPosition(new Vec3());
    fx('roadArrow', e.id, at.x, at.y, at.z, e.facing, e.damage);
    if (second) b.pairs = (b.pairs ?? 0) + 1;
    b.followUp = !second && dist >= PAIR_FROM ? 1 : 0;
    if (b.followUp) e.cd = d.recover;
    else b.strafe *= -1;
  }]], () => { b.followUp = 0; });
}

foeAI({ raid, highwayBow });

declare module '../foeKit' {
  interface FoeFx {
    roadArrow(id: number, x: number, y: number, z: number, yaw: number, damage: number): void;
    roadBoards(x: number, z: number): void;
    roadFlint(id: number): void;
    roadNock(): void;
  }
}

foeFx({
  roadNock() { sfx.nock(0); },
  roadBoards(x, z) {
    if (import.meta.env?.FIGHT_SERVER) return;
    const ground = groundHeight(x, z), board = new Vec3(x, ground + 0.84, z);
    debris(board, { color: 0xb47d42, count: 9, speed: 2.1, size: 0.078, life: 0.54, ground });
    burst(board, { color: 0xffdf95, colorEnd: 0xbf4318, count: 6, speed: 1.65, up: 1.5,
      intensity: 2.3, size: 0.11, life: 0.21, gravity: 12, ground });
  },
  // The arrowhead catches the light just as his aim locks. Both shots have
  // the same dodge window. An interrupted draw never reaches this event.
  roadFlint(id) {
    if (import.meta.env?.FIGHT_SERVER) return;
    const e = enemyById(id), tip = e?.model.tip;
    if (!e?.alive || !tip?.visible) return;
    const { x, y, z } = tip.localToWorld(new Vec3(0, 0, ARROW / 2));
    const color = col(0xd9f6ff, 4.8), colorEnd = col(0x78c9ff, 1.6);
    particles.glow.spawn({ x, y, z, color, colorEnd, size: 0.46, sizeEnd: 0.08, life: COMMIT, gravity: 0 });
    burst({ x, y, z }, { color: 0xc2edff, colorEnd: 0x8cbcff, count: 6, spread: 0.015,
      speed: 1.25, up: 0.75, size: 0.068, intensity: 3.5, life: COMMIT, gravity: 2 });
  },
  roadArrow(id, x, y, z, yaw, damage) {
    const e = enemyById(id), shot = e?.def.projectile;
    if (!e || !shot) return;
    const dir = new Vec3(Math.sin(yaw), 0, Math.cos(yaw));
    const mesh = import.meta.env?.FIGHT_SERVER ? undefined : borrowProjectileMesh(arrowGeometry(), arrowMat, 'projectile');
    mesh?.scale.setScalar(1);
    mesh?.quaternion.setFromUnitVectors(new Vec3(0, 0, 1), dir);
    spawnProjectile({
      pos: new Vec3(x, y, z), dir, speed: shot.speed, radius: shot.radius, life: 1.5,
      mesh, pooledMesh: true, hostile: true, shooter: e, color: shot.color, tip: ARROW / 2, point: ARROW / 2, swept: true,
      trail: { color: 0xcbf0ff, colorEnd: 0x72bde7, intensity: 2.6, rate: 184, size: 0.15, life: 0.105 },
      tick(proj) {
        const settle = Math.min(1, Math.hypot(proj.pos.x - x, proj.pos.z - z) / 2.2);
        proj.pos.y = y + (groundHeight(proj.pos.x, proj.pos.z) + 1.1 - y) * settle;
        if (proj.mesh) proj.mesh.position.y = proj.pos.y;
      },
      onHit(target, proj) {
        if ('cls' in target) hurtPlayer(target, damage, 'physical', proj.pos, { foe: e, attack: 'bolt' });
        else strayHit(target, damage, 'physical', proj.pos);
        if (!import.meta.env?.FIGHT_SERVER) burst(proj.pos, { color: 0xc6efff, colorEnd: 0x86b5cc, count: 7,
          speed: 2.2, up: 1, life: 0.18, size: 0.1, spread: 0.035, ground: groundHeight(proj.pos.x, proj.pos.z) });
        sfx.arrowHit(0.7);
      },
    });
    sfx.bow(0.8);
  },
});
