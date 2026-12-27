// Bertram's tools stir up dust and sparks only where they actually meet the room.
import { type Node, Vec3 } from '../engine/api/index.ts';
import { col, particles } from '../fx/particles';
import { mulberry } from '../util';

/** The same contact test works for a guest watching the host's keeper. No task timer or network event needed. */
export function choreTraces(room: Node, broom: Node, poker: Node, bristles: number, hook: number) {
  const rng = mulberry(1709);
  const foot = new Vec3(), prev = new Vec3(), local = new Vec3();
  let last: Node | null = null, swept = 0, cooling = 0;
  return (tool: 'broom' | 'poker' | null, dt: number): void => {
    const held = tool === 'broom' ? broom : tool === 'poker' ? poker : null;
    if (!held) { last = null; return; }
    held.localToWorld(foot.set(0, held === broom ? bristles : hook, 0));
    room.worldToLocal(local.copy(foot));
    cooling -= dt;
    if (held === last && dt > 0 && foot.distanceTo(prev) < 0.15) {
      if (held === broom && Math.abs(local.y) < 0.075) {
        const dx = foot.x - prev.x, dz = foot.z - prev.z;
        swept += Math.hypot(dx, dz);
        if (swept >= 0.05) {
          swept = 0;
          particles.smoke.spawn({
            x: foot.x, y: foot.y - local.y + 0.03, z: foot.z, vx: dx / dt * 0.6, vz: dz / dt * 0.6,
            vy: 0.15 + rng() * 0.12, size: 0.1, sizeEnd: 0.33, alpha: 0.41, color: col(0xd6ab74),
            life: 0.46 + 0.22 * rng(), drag: 1.2, ground: foot.y - local.y,
          });
        }
      }
      // An inward stroke through the coals, distinct from carrying the poker back to its hook.
      if (held === poker && cooling <= 0 && local.z < -3.19 && Math.abs(local.x - 0.6) < 0.6
        && local.y < 0.59 && prev.z - foot.z > 0.075 * dt) {
        cooling = 1.45;
        for (let i = 0; i < 12; i++) {
          particles.glow.spawn({
            x: foot.x, y: foot.y + 0.03, z: foot.z, vx: (rng() - 0.5) * 0.92, vy: 0.55 + rng() * 1.42,
            vz: 0.12 + rng() * 0.58, life: 0.42 + rng() * 0.44, size: 0.018 + rng() * 0.023, sizeEnd: 0,
            color: col(0xffac43, 1.6), colorEnd: col(0x9e2806, 0.3), gravity: 1.5, drag: 0.85,
          });
        }
      }
    }
    last = held;
    prev.copy(foot);
  };
}
