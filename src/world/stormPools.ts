// A world grid keeps the same puddles underfoot when the camera turns. The
// outer cells fade away before the next row replaces them. Wet hollows keep
// their water after the shower ends, but the surface stops breaking up.
import { Attribute, DynamicDrawUsage, Geometry, LitMaterial, Mesh } from '../engine/api/index.ts';
import { weather } from '../game/weatherState';
import { mulberry, TAU } from '../util';
import type { stormRoofs } from './stormRoofs';

type Floor = (x: number, z: number) => number;
type Ripple = (x: number, y: number, z: number, size: number, life: number) => void;
const CELL = 3.7, RINGS = 3, SIDES = 20, N = 4;
const ROW = 1 + RINGS * SIDES;

export function stormPools(roofs: ReturnType<typeof stormRoofs>) {
  const geometry = new Geometry(), faces: number[] = [];
  const slots = (2 * N + 1) ** 2;
  const pos = new Attribute(new Float32Array(3 * slots * ROW), 3).setUsage(DynamicDrawUsage);
  const rgb = new Attribute(new Float32Array(4 * slots * ROW), 4).setUsage(DynamicDrawUsage);
  for (let base = 0; base < slots * ROW; base += ROW) {
    for (let i = 0; i < SIDES; i++) {
      const a = base + 1 + i, b = base + 1 + (i + 1) % SIDES;
      faces.push(base, a, b);
      for (let j = 1; j < RINGS; j++) {
        const u = a + j * SIDES, v = b + j * SIDES;
        faces.push(u - SIDES, u, v, u - SIDES, v, v - SIDES);
      }
    }
  }
  geometry.setIndex(faces);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', rgb);
  const normal = new Attribute(new Float32Array(3 * slots * ROW), 3);
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, 0, 1, 0);
  geometry.setAttribute('normal', normal);
  const mat = new LitMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.19 });
  const mesh = new Mesh(geometry, mat);
  mesh.name = 'Rainwater in hollows';
  mesh.frustumCulled = false;
  const pools: { x: number; y: number; z: number; r: number; phase: number; alpha: number }[] = [];
  let lastX = Infinity, lastZ = Infinity, lastWet = 0, far = 0;

  function collect(x: number, z: number, floor: Floor, low: boolean) {
    lastX = x; lastZ = z; lastWet = weather.wet;
    pools.length = 0;
    far = low ? N - 1 : N;
    const roof = roofs.at;
    function basin(px: number, pz: number, r: number, alpha: number, rng: () => number, along?: number) {
      if (alpha <= 0 || pools.length >= slots) return;
      const y = floor(px, pz);
      if (roof(px, pz) > y + 0.1) return;
      // Never wrap water up a stair or over the lip of a sloping bank.
      const at = pools.length * ROW, phase = TAU * rng(), turn = along ?? TAU * rng();
      const c = Math.cos(turn), s = Math.sin(turn);
      const narrow = along === undefined ? 0.49 + 0.34 * rng() : 0.27 + 0.21 * rng();
      let flat = true;
      pos.setXYZ(at, px, y + 0.023, pz);
      rgb.setXYZW(at, 0.126, 0.171, 0.205, alpha * 0.79);
      for (let k = 0; k < SIDES && flat; k++) {
        const a = k * TAU / SIDES;
        const edge = r * (1 + 0.16 * Math.cos(3 * a + phase) + 0.11 * Math.sin(5 * a) - rng() * 0.13);
        const u = edge * Math.sin(a), v = edge * Math.cos(a) * narrow;
        const dx = c * u + s * v, dz = c * v - s * u;
        const glint = 0.72 + 0.27 * Math.cos(a + turn);
        for (let ring = 0; ring < RINGS; ring++) {
          const index = at + 1 + k + ring * SIDES;
          const f = ring === 0 ? 0.54 : ring === 1 ? 0.87 : 1.06;
          const tx = px + dx * f, tz = pz + dz * f, h = floor(tx, tz);
          if (Math.abs(h - y) > 0.035 || roof(tx, tz) > h + 0.1) { flat = false; break; }
          pos.setXYZ(index, tx, h + 0.023, tz);
          if (!ring) rgb.setXYZW(index, 0.14 * glint, 0.19 * glint, 0.23 * glint, alpha * 0.74);
          else rgb.setXYZW(index, 0.042, 0.038, 0.028, ring === 1 ? alpha * 0.54 : 0);
        }
      }
      if (flat) pools.push({ x: px, y, z: pz, r: r * narrow, phase, alpha });
    }
    // Elongated, tapering patches of runoff, aligned to the local roof
    // normal in plan. The wet rib grows outwards from each impact point
    // and recedes towards it when the sky clears.
    for (const r of roofs.near) {
      for (const lip of r.lips) {
        if (pools.length >= (low ? 14 : 24)) break;
        const distance = Math.hypot(lip.x - x, lip.z - z);
        const alpha = Math.min(1, (CELL * far - distance) / 3, lastWet * 3);
        if (alpha <= 0) continue;
        const radius = (0.23 + 0.24 * lip.phase) * Math.sqrt(lastWet);
        const d = 0.28 + radius * 0.74;
        const turn = Math.atan2(-lip.cos, lip.sin) + 0.38 * (lip.rate - 1.3);
        basin(lip.x + d * lip.sin, lip.z + d * lip.cos, radius, alpha, mulberry(lip.phase * 65536), turn);
      }
    }
    const column = Math.round(x / CELL), row = Math.round(z / CELL);
    for (let i = column - far; i <= column + far; i++) for (let j = row - far; j <= row + far; j++) {
      const rng = mulberry(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 7293);
      if (rng() > 0.57) continue;
      const px = CELL * (i + rng() * 0.66 - 0.33), pz = CELL * (j + rng() * 0.66 - 0.33);
      const distance = Math.hypot(px - x, pz - z);
      const water = Math.max(0, (lastWet - rng() * 0.32) * 1.45);
      const alpha = Math.min(1, (CELL * far - distance) / 3, water * 4);
      const r = (0.33 + 0.78 * rng()) * Math.sqrt(Math.min(water, 1));
      basin(px, pz, r, alpha, rng);
    }
    geometry.setDrawRange(0, pools.length * SIDES * (2 * RINGS - 1) * 3);
    pos.needsUpdate = rgb.needsUpdate = true;
  }

  function step(t: number, x: number, z: number, floor: Floor, low: boolean, ripple: Ripple) {
    if (weather.wet < 0.004) { mesh.visible = false; return; }
    if (!mesh.visible || Math.hypot(x - lastX, z - lastZ) > 1.1 || Math.abs(weather.wet - lastWet) > 0.018
      || far !== (low ? N - 1 : N)) collect(x, z, floor, low);
    mesh.visible = true;
    mat.opacity = Math.min(1, weather.wet * 3);
    if (!weather.rain) return;
    for (const pool of pools) {
      const count = low ? 1 : 2;
      for (let i = 0; i < count; i++) {
        const wave = t * (1.65 + 0.28 * i) + pool.phase + i * 0.42;
        const seed = Math.floor(wave), age = wave - seed;
        const dx = pool.r * 0.39 * Math.sin(seed * 3.78 + pool.phase);
        const dz = pool.r * 0.37 * Math.cos(seed * 4.19 - pool.phase);
        const px = pool.x + dx, pz = pool.z + dz;
        ripple(px, floor(px, pz) + 0.029, pz, Math.min(0.24, pool.r * 0.49) * (0.08 + age),
          pool.alpha * weather.rain * (1 - age));
      }
    }
  }
  return { mesh, step };
}
