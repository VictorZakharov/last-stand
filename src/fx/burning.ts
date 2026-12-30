// Body fire for every source of burning. The flame roots stay on the foe, the tips
// drift with the air. As with dazed stars, one instanced draw holds the whole wave.
import { Color, DynamicDrawUsage, InstancedMesh, Mat4, type World } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { additive } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { clamp, makeFbm, smooth } from '../util';
import type { Enemy } from '../entities/enemy';

const LIMIT = 1024;
const matrix = new Mat4(), tint = new Color();
let mesh: ReturnType<typeof makeField> | undefined;
let count = 0;

// A forked flame with a pale heart, an orange skirt and a ragged red edge.
// Keep the surrounding haze soft so separate flames join up at a distance.
function flameMap() {
  const size = 128, canvas = canvasOf(size), ctx = ctx2d(canvas);
  const image = ctx.createImageData(size, size), p = image.data;
  const noise = makeFbm(749, 5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size, h = 1 - (y + 0.5) / size;
    const billow = noise(u, h * 0.7) - 0.5;
    const across = u - 0.5 + h * (0.095 * Math.sin(8 * h) + 0.22 * billow);
    const w = Math.pow(Math.sin(h * Math.PI), 0.52) * (1 - 0.73 * h);
    const main = 0.34 * w - Math.abs(across);
    const fork = 0.14 * w - Math.abs(across - 0.22 * w - 0.08 * Math.sin(5 * h));
    const edge = Math.max(main, fork - 0.32 * Math.max(0, h - 0.48)) + billow * 0.17;
    const hot = clamp(edge * 5.6 + 0.23 - 0.53 * h, 0, 1);
    const fade = clamp(Math.min(h, 1 - h) * 12, 0, 1);
    const i = (y * size + x) * 4;
    p[i] = 255;
    p[i + 1] = 48 + 178 * hot;
    p[i + 2] = 9 + 90 * hot ** 3;
    p[i + 3] = 255 * fade * (0.84 * smooth(clamp(0.5 + edge * 13, 0, 1))
      + 0.16 * clamp(1 + edge * 5, 0, 1));
  }
  ctx.putImageData(image, 0, 0);
  return textureFromCanvas(canvas);
}

function makeField() {
  const geo = plane(1, 1, 1, 6).translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  // Curl out from the surface so the flames also show from above.
  for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.27 * Math.sin(pos.getY(i) * 3.6));
  const mat = additive(0xffffff, 1);
  mat.map = flameMap();
  const field = new InstancedMesh(geo, mat, LIMIT);
  field.name = 'burning foes';
  field.frustumCulled = false;
  field.raycast = () => undefined;
  field.setColorAt(0, tint);
  field.instanceMatrix.setUsage(DynamicDrawUsage);
  field.instanceColor!.setUsage(DynamicDrawUsage);
  field.count = 0;
  return field;
}

/** Stagger the tongues from shins to shoulders. Their timing depends on game time
 *  and foe id, so refreshing a burn never restarts the movement. */
export function bodyFire(foe: Enemy, time: number, crowded: boolean): void {
  if (!mesh || count >= LIMIT) return;
  const radius = Math.min(foe.radius, foe.height * 0.45);
  const h = foe.height, floor = foe.worldY, seed = foe.id * 2.39996;
  const fade = smooth(Math.min(1, foe.burning / 0.33));
  const n = crowded ? 5 : 12;
  const drift = Math.min(0.075, radius / Math.max(1, Math.hypot(foe.vel.x, foe.vel.z)));
  for (let i = 0; i < n && count < LIMIT; i++) {
    const phase = seed + i * 2.4;
    const age = (time * (1.12 + (i % 4) * 0.14) + i * 0.618 + Math.abs(seed)) % 1;
    const plume = Math.sin(age * Math.PI);
    const angle = phase + 0.17 * Math.sin(time * 4 + phase);
    const s = Math.sin(angle), c = Math.cos(angle);
    const ring = radius * (0.65 + 0.14 * Math.sin(phase * 3));
    const base = 0.07 + (i % 5) * 0.13 + age * 0.16;
    const height = h * (0.18 + 0.26 * plume) * (1.05 - base * 0.36) * (0.5 + 0.5 * fade);
    const width = radius * (crowded ? 2.2 : 1.58) * (1.15 - 0.52 * age);
    const sway = radius * (0.38 * Math.sin(time * 7 + phase) + 0.22 * Math.sin(time * 11 - phase));
    const lean = age * drift;
    matrix.set(
      c * width, c * sway - foe.vel.x * lean, s * radius, foe.pos.x + s * ring,
      0, height, 0, floor + h * base,
      -s * width, -s * sway - foe.vel.z * lean, c * radius, foe.pos.z + c * ring,
      0, 0, 0, 1,
    );
    const light = fade * plume * (crowded ? 3.7 : 2.9);
    mesh.setMatrixAt(count, matrix);
    mesh.setColorAt(count++, tint.setRGB(light, light * (1 - age * 0.68), light * 0.42));
  }
}

export const burningField = {
  init(scene: World): void {
    mesh = makeField();
    scene.add(mesh);
    count = 0;
  },
  update(): void {
    if (!mesh) return;
    mesh.visible = count > 0;
    mesh.count = count;
    if (count) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    count = 0;
  },
  clear(): void {
    count = 0;
    if (mesh) { mesh.count = 0; mesh.visible = false; }
  },
};
