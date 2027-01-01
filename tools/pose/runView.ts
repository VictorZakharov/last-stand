// Fixed world marks for judging a plant. The little plan stays north-up even as the camera changes sides.
import { LitMaterial, Mesh } from '../../src/engine/api/index.ts';
import { circle, plane } from '../../src/engine/api/shapes/index.ts';
import { canvasOf, ctx2d, toTexture } from '../../src/core/textures';
import type { RunningStep } from './runCourse';

/** A pair of metre squares in each direction. Both axes stay legible when he doubles back. */
export function runFloor(steps: RunningStep[]) {
  const canvas = canvasOf(256);
  const pen = ctx2d(canvas);
  pen.fillStyle = '#969796';
  pen.fillRect(0, 0, 256, 256);
  pen.fillStyle = '#909190';
  pen.fillRect(0, 0, 128, 128);
  pen.fillRect(128, 128, 128, 128);
  for (const line of [0, 128, 256]) {
    pen.fillStyle = '#808382';
    pen.fillRect(line - 1, 0, 2, 256);
    pen.fillRect(0, line - 1, 256, 2);
    pen.fillStyle = '#c4c5bd';
    for (const x of [0, 128, 256]) {
      pen.fillRect(x - 8, line - 1, 16, 2);
      pen.fillRect(x - 1, line - 8, 2, 16);
    }
  }
  const half = 16 + Math.ceil(steps.reduce((far, step) => Math.max(far, step.position.length()), 0));
  const map = toTexture(canvas, true, half);
  const material = new LitMaterial({ color: 0xffffff, map, roughness: 1 });
  const tile = plane(2 * half, 2 * half).rotateX(-Math.PI / 2);
  const mesh = new Mesh(tile, material);
  // One mark every half metre along the actual path. Don't paint the same line twice on the return.
  const chalk = new LitMaterial({ color: 0xe2d9b9 });
  const dot = circle(0.042, 16).rotateX(-Math.PI / 2);
  if (steps.some(({ position }) => Math.abs(position.x) > 0.1)) {
    let distance = 0;
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1].position;
      const b = steps[i].position;
      const length = a.distanceTo(b);
      distance += length;
      if (distance < 0.5) continue;
      distance -= 0.5;
      const mark = new Mesh(dot, chalk);
      mark.position.lerpVectors(a, b, 1 - distance / length);
      mark.position.y = 0.002;
      mesh.add(mark);
    }
  }
  return {
    mesh,
    dispose() {
      dot.dispose();
      chalk.dispose();
      tile.dispose();
      material.dispose();
      map.dispose();
    },
  };
}

/** Draw his actual path, facing and current speed. A pivot turns the arrow before he accelerates away. */
export function courseCaption(name: string, steps: RunningStep[], study: boolean, label?: string) {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const { position: p } of steps) {
    left = Math.min(left, p.z);
    right = Math.max(right, p.z);
    top = Math.max(top, p.x);
    bottom = Math.min(bottom, p.x);
  }
  const scale = Math.min(216 / (right - left), 48 / (top - bottom));
  const line = steps.map(({ position: p }) => ({
    x: (p.z - (left + right) / 2) * scale,
    y: ((top + bottom) / 2 - p.x) * scale,
  }));
  const accent = study ? '#ffbf69' : '#b0cde8';
  return (frame: number) => (pen: CanvasRenderingContext2D) => {
    const width = pen.canvas.width;
    pen.fillStyle = '#141b24';
    pen.fillRect(0, 0, width, 80);
    pen.fillStyle = accent;
    pen.fillRect(20, 19, 3, 42);
    pen.font = '600 20px Segoe UI, sans-serif';
    pen.fillText(label ?? (study ? 'Run study' : 'Current run'), 35, 35);
    pen.font = '16px Segoe UI, sans-serif';
    pen.fillStyle = '#edf3fa';
    pen.fillText(name, 35, 58);
    pen.textAlign = 'right';
    pen.font = '600 19px Segoe UI, sans-serif';
    pen.fillText(`${steps[frame].speed.toFixed(1)} m/s`, width - 22, 47);
    pen.translate(width / 2 + 21, 40);
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    pen.lineWidth = 3;
    for (const end of [line.length - 1, frame]) {
      pen.strokeStyle = end === frame ? accent : '#495867';
      pen.beginPath();
      for (let i = 0; i <= end; i++) pen.lineTo(line[i].x, line[i].y);
      pen.stroke();
    }
    pen.translate(line[frame].x, line[frame].y);
    pen.rotate(-steps[frame].yaw);
    pen.fillStyle = '#ffffff';
    pen.strokeStyle = '#141b24';
    pen.beginPath();
    pen.moveTo(11, 0);
    pen.lineTo(-7, 7);
    pen.lineTo(-4, 0);
    pen.lineTo(-7, -7);
    pen.closePath();
    pen.stroke();
    pen.fill();
  };
}
