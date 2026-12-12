// Splintering Bolt: a fan of homing arcane bolts that split on impact.
import { streamers, streakLight, trailBehind } from '../../fx/mageStreams';
import { Mesh, Vec3 } from '../../engine/api/index.ts';
import { borrowProjectileMesh, spawnProjectile } from '../projectiles';
import { hitEnemy } from '../damage';
import { burst } from '../../fx/particles';
import { flash } from '../../fx/lights';
import type { InstantSkill, Needs } from './types';
import type { Enemy } from '../../entities/enemy';
import type { Player } from '../../entities/player';

type Def = Needs<'damage' | 'missiles' | 'spread' | 'speed' | 'splitCount' | 'splitDamage' | 'range' | 'color' | 'trailEnd'>;
import type { SkillDef } from '../../types';
import { aimedFoe } from './quarryMark';
import { sfx } from '../../core/audio';

const shard = streamers('splinter'), light = streakLight();

function launch(
  player: Player, origin: Vec3, angle: number, def: Def, damage: number, gen: number, ignore: Set<Enemy>, withLight: boolean,
  judged: Set<Enemy>, aimedAt?: Enemy | null,
): void {
  const dir = new Vec3(Math.sin(angle), 0, Math.cos(angle));
  const mesh = borrowProjectileMesh(shard, light);
  mesh.scale.setScalar(gen ? 0.62 : 1);
  trailBehind(mesh, dir);
  spawnProjectile({
    mesh, pooledMesh: true, tick: p => trailBehind(mesh, p.vel),
    pos: origin, dir, speed: def.speed * (gen ? 0.85 : 1), radius: gen ? 0.3 : 0.38,
    life: (def.range / def.speed) * (gen ? 0.6 : 1),
    color: def.color,
    glow: withLight ? 10 : 0, homing: gen ? 5 : 2.2, aimedAt, ignore, by: player, judged,
    trail: { color: def.color, colorEnd: def.trailEnd, size: gen ? 0.135 : 0.21, rate: gen ? 50 : 90, life: 0.22 },
    onHit: (target, proj) => {
      const enemy = target as Enemy;   // friendly projectiles only hit enemies
      hitEnemy(enemy, damage, { by: player, skill: def, tags: def.tags, type: 'arcane', knock: 1.2, from: proj.pos,
        at: proj.pos, flight: proj.vel, blow: { dir: { x: proj.vel.x, z: proj.vel.z }, lift: 0.25, on: { x: proj.pos.x, z: proj.pos.z } } });
      burst(proj.pos, { count: gen ? 8 : 14, color: def.color, speed: 4, life: 0.35, size: 0.28 });
      sfx.boltBurst(gen === 0);
      if (gen === 0) {
        flash({ color: def.color, intensity: 12, distance: 5, life: 0.15, pos: proj.pos });
        const heading = Math.atan2(proj.vel.x, proj.vel.z);
        const n = def.splitCount;
        for (let i = 0; i < n; i++) {
          const a = heading + (i - (n - 1) / 2) * 1.1;
          launch(player, proj.pos.clone(), a, def, damage * def.splitDamage, 1, new Set([enemy]), false, judged);
        }
      }
    },
  });
}

const skill: InstantSkill = {
  warm: () => [new Mesh(shard, light)],
  anim: 'point',
  pose(player, _def, action) { action.yaw = player.shotHeading(player.castPoint, player.aim); },
  hits(rawDef) {
    const def = rawDef as Def;
    return [
      { per: 'bolt', base: def.damage, type: 'arcane' },
      { per: 'split bolt', base: def.damage * def.splitDamage, type: 'arcane', note: `${def.splitCount} split off the foe it strikes` },
    ];
  },
  cast(player, rawDef, target) {
    const def = rawDef as Def;
    const origin = player.castPoint;
    const base = player.shotHeading(origin, target);
    const n = def.missiles;
    // (the cast's bolts and their splits seen coming as one: entities/evade.ts)
    const judged = new Set<Enemy>();
    // Use the crosshair contact, or the body at the reported aim point on
    // touch and remote casts. Splinters pick new targets independently.
    const aimedAt = aimedFoe(player, target, 0.38);
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * def.spread;
      launch(player, origin.clone(), a, def, def.damage, 0, new Set(), i === Math.floor(n / 2), judged, aimedAt);
    }
    burst(origin, { count: 6, color: def.color, speed: 1.6, life: 0.16, size: 0.13, gravity: 0 });
    sfx.bolt();
  },
};

export default skill;
