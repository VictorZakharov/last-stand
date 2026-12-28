// A passing visitor holds the sentry's attention without turning his boots.
// The neck eases onto this mark in folk.ts. Release before the visitor
// goes behind him so the head never whips round through the other side.
import type { Node, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { lineClear } from '../navigation';
import { visitorAngle } from './sentry';

export function visitor(root: Node, mark: Vec3, upper = false, hero = G.player?.pos) {
  if (!hero || !G.player?.obj) return null;
  const { x, y, z } = root.position;
  const dx = hero.x - x, dz = hero.z - z;
  const h = G.player.obj.position.y;
  const yaw = visitorAngle(dx, dz, h - y, root.rotation.y);
  if (yaw === null) return null;
  const d = Math.hypot(dx, dz);
  // Start beyond the watchman's own shoulder. The isolated studio has
  // no arena collision list, while a live room also checks the sight line.
  if (G.arena?.obstacles && !lineClear(x + dx * 0.34 / d, z + dz * 0.34 / d,
    hero.x, hero.z, 0, y + 1.6, false, upper)) return null;
  return mark.set(x + 5 * Math.sin(yaw), y + 1.6 + (h - y) * 5 / d, z + 5 * Math.cos(yaw));
}
