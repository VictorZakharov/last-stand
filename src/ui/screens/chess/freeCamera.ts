// A local chess camera. Keep the lens where the previous shot left it, even mid-glide.
import { isDown } from '../../../core/input';
import type { Shot } from '../../../core/renderer';
import { Vec3 } from '../../../engine/api/index.ts';
import { G } from '../../../state';
import { boardWorld, chessTable } from '../../../world/chessTable';
import type { Nudge } from './chessShot';

const LIMIT = Math.PI / 2 - 0.001;
export class FreeCamera {
  private readonly pos = G.camera.position.clone();
  private readonly fov = G.camera.fov;
  private readonly direction = new Vec3(0, 0, -1).applyQuaternion(G.camera.quaternion);
  private readonly yaw = Math.atan2(-this.direction.z, -this.direction.x);
  private readonly pitch = -Math.asin(Math.max(-1, Math.min(1, this.direction.y)));

  tilt(offset: number): number {
    return Math.max(-LIMIT, Math.min(LIMIT, this.pitch + offset)) - this.pitch;
  }

  // Move on a level plane even when looking straight down. Space and Ctrl own altitude.
  move(dt: number, turn: number): boolean {
    const ahead = Number(isDown('w')) - Number(isDown('s'));
    const right = Number(isDown('d')) - Number(isDown('a'));
    const up = Number(isDown('space')) - Number(isDown('controlleft') || isDown('controlright'));
    const length = Math.hypot(ahead, right, up);
    if (!length) return false;
    const speed = dt * 0.95 / length, angle = this.yaw + turn;
    const c = Math.cos(angle), s = Math.sin(angle);
    const center = boardWorld(), p = this.pos;
    p.x += (s * right - c * ahead) * speed;
    p.z -= (c * right + s * ahead) * speed;
    // Keep flight local to this board and below the low beams in the Homestead.
    const radius = Math.hypot(p.x - center.x, p.z - center.z);
    if (radius > 3) {
      p.x = center.x + (p.x - center.x) * 3 / radius;
      p.z = center.z + (p.z - center.z) * 3 / radius;
    }
    const high = chessTable()?.venue === 'home' ? 1.16 : 1.95;
    p.y = Math.max(center.y + 0.08, Math.min(center.y + high, p.y + up * speed));
    return true;
  }

  shot(offset: Nudge): Shot {
    const yaw = this.yaw + offset.yaw, pitch = this.pitch + offset.pitch;
    const flat = Math.cos(pitch);
    const look = new Vec3(-flat * Math.cos(yaw), -Math.sin(pitch), -flat * Math.sin(yaw)).add(this.pos);
    return { pos: this.pos, look, fov: Math.min(105, this.fov * offset.zoom), near: 0.03, worldArms: true, glide: 1e4 };
  }
}
