// Keep prompts, overheard lines and direct replies on the same sight line.
import { HALL } from '../data/castleKeep';
import type { Vec3 } from '../engine/api/index';
import { G } from '../state';
import { groundHeight, standsAloft } from '../world/ground';
import { lineClear } from '../world/navigation';
import { wallHit } from '../world/wall';

const hit = wallHit();
const face = { along: 0, off: 0, nx: 0, nz: 0 };

/** The two eyes must be within earshot and on the same side of a closed door. */
export function connects(a: Vec3, b: Vec3, max: number): boolean {
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  if (d > max || Math.abs(a.y - b.y) > 1.15 || d < 0.36) return false;
  const k = Math.min(0.42, 0.47 / d), dx = (b.x - a.x) * k, dz = (b.z - a.z) * k;
  const { room, wall } = G.arena;
  if (room !== 'castle' && room !== 'castleKeep' && room !== 'castleHigh' && room !== 'castleCellars') {
    // Keep the road's seated listener and village furniture rules.
    const height = room === 'wagon' ? Math.min(1.46, a.y, b.y) : 1.03;
    return lineClear(a.x + dx, a.z + dz, b.x - dx, b.z - dz, 0.04, height);
  }

  // Leave out the speakers' own collision circles. Heights of furniture
  // are relative to its floor, whereas a cast through a doorway uses the
  // actual eyes, including the rise between two people on the stairs.
  const up = standsAloft();
  const height = Math.min(a.y - groundHeight(a.x, a.z), b.y - groundHeight(b.x, b.z));
  if (!lineClear(a.x + dx, a.z + dz, b.x - dx, b.z - dz, 0.04, height, false, up)) return false;
  if (wall.cast(a, b, hit)) return false;
  // The gallery partitions are walking outlines only (meetWalls). Only
  // test these where the line reaches a side room. The rail and the
  // central stair's invisible edges do not reach a standing head.
  if (up && room === 'castleKeep' && Math.max(Math.abs(a.x), Math.abs(b.x)) >= HALL.half) {
    return !wall.faceAhead(a.x, a.z, (b.x - a.x) / d, (b.z - a.z) / d, 0, d, face);
  }
  return true;
}
