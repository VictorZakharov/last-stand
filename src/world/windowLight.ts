// Window light stays in the room's frame, even when the camera takes the front wall away.
import { floats, type CanvasTexture, type Geometry, type Vec3 } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';

let glass: CanvasTexture | undefined;

/** One diamond-leaded window. The actual wooden crossbars stand in front of the glass. */
export function windowGlass(): CanvasTexture {
  if (glass) return glass;
  const canvas = canvasOf(128, 128), g = ctx2d(canvas);
  const sky = g.createRadialGradient(65, 35, 5, 64, 50, 88);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.6, '#cdd5df');
  sky.addColorStop(1, '#565460');
  g.fillStyle = sky;
  g.fillRect(0, 0, 128, 128);
  for (const s of [-1, 1]) {
    g.beginPath();
    for (let x = -128; x <= 256; x += 32) {
      g.moveTo(x, 0);
      g.lineTo(x + 96 * s, 128);
    }
    g.strokeStyle = 'rgba(33, 28, 24, 0.76)';
    g.lineWidth = 1.6;
    g.stroke();
  }
  glass = textureFromCanvas(canvas);
  return glass;
}

export interface WindowWall {
  at: Vec3;
  turn: number;
  windows: readonly { x: number; half: number; low: number; high: number }[];
}

/** Bake the two-by-two panes and a little scattered light in the boards' vertex colours.
 *  The floor keeps its grain, normals and shadows. No transparent sheet over shoes or rugs. */
export function windowLight(plane: Geometry, walls: readonly WindowWall[], warm: boolean): void {
  const { position } = plane.attributes;
  const tint = floats(position.count * 3, 3);
  tint.array.fill(1);
  for (const wall of walls) {
    const c = Math.cos(wall.turn), s = Math.sin(wall.turn);
    for (const pane of wall.windows) {
      const mid = (pane.low + pane.high) / 2, span = (pane.high - pane.low) / 2;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) - wall.at.x, z = position.getZ(i) - wall.at.z;
        const depth = x * s + z * c;
        const u = Math.abs(x * c - z * s - pane.x - depth * 0.24) / pane.half;
        const v = Math.abs(depth / 1.36 - mid) / span;
        if (u > 2.4 || v > 2.4) continue;
        const beam = Math.max(0, Math.min(1, (1.2 - Math.max(u, v)) * 3.5, Math.min(u, v) * 4));
        const wash = Math.max(0, 1 - (u * u + v * v) / 5.76);
        const k = beam + wash * wash * 0.64;
        // Compensate for the oak's red albedo under the candles.
        if (warm) tint.setXYZ(i, 1 + k, 1 + k * 0.82, 1 + k * 0.45);
        else tint.setXYZ(i, 1 + k * 0.16, 1 + k * 1.7, 1 + k * 5.6);
      }
    }
  }
  plane.setAttribute('color', tint);
}
