// Enemy spawning with a summoning effect.
import { G } from '../state';
import { Enemy, type EnemyOpts } from './enemy';
import { markFoeGridDirty } from '../world/foeGrid';
import { shockwave } from '../fx/effects';
import { flash } from '../fx/lights';
import { sfx } from '../core/audio';
import type { Vec3 } from '../engine/api/index.ts';
import { enemyIndex } from './enemyAI';
import type { EnemyId } from '../data/enemies';

/** Co-op: where the host reports each new enemy to the guests (set by net/sync). */
let spawnSink: ((e: Enemy) => void) | null = null;
export function setSpawnSink(fn: typeof spawnSink): void { spawnSink = fn; }

export function spawnEnemy(type: EnemyId, pos: Vec3, opts: Omit<EnemyOpts, 'pos'> & { staged?: boolean } = {}): Enemy {
  return enterEnemy(new Enemy(type, { ...opts, pos }), pos, opts.staged);
}

/** Only on entry does a prepared foe join the simulation, announce itself or play its effects. */
export function enterEnemy(e: Enemy, pos: Vec3, staged = false): Enemy {
  G.enemies.push(e);
  enemyIndex.enter(e);
  markFoeGridDirty();
  if (staged) {
    // A scene owns the entrance, including the first pose and the reveal effects.
    e.spawning = 0;
    e.obj.position.y = pos.y;
  } else {
    shockwave(pos, { color: 0xb050ff, intensity: 2.5, from: 0.2, to: e.radius * 2.5, life: 0.6 });
    if (e.hero || e.boss) flash({ color: 0xb050ff, intensity: 30, distance: 8, life: 0.8, pos: { x: pos.x, y: 1.5, z: pos.z } });
    sfx.spawn();
  }
  spawnSink?.(e);
  return e;
}
