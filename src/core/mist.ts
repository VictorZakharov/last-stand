// Limited Vision. Sample the same moving air for the sight rays, foes, minimap and mist geometry.
import { latticeNoise } from './patterns';

const TAU = 2 * Math.PI;
const SAMPLES = 128;
const rim = Array.from({ length: SAMPLES }, (_, i) => {
  const angle = TAU * i / SAMPLES;
  return { x: Math.cos(angle), z: Math.sin(angle), reach: 1 };
});
const banks = latticeNoise(16, 16, 397);
const curls = latticeNoise(32, 32, 398);
const clearing = { x: 0, z: 0 };
const wisps = { x: 0, z: 0 };
let lastTime = 0;
let revision = 0;

/** Share of Limited Vision supplied by distance fog instead of the overhead sight mask. */
export const mistView = { depth: 0 };

export const mistCentre = (): Readonly<typeof clearing> => clearing;
export const mistWisps = (): Readonly<typeof wisps> => wisps;
export const mistRevision = (): number => revision;
/** Unit directions and relative reaches in winding order, shared by the scene and minimap. */
export const mistRim: readonly Readonly<typeof rim[number]>[] = rim;

/** Local radius relative to the nominal reach. Interpolate across the seam too. */
export function mistEdge(angle: number): number {
  const at = angle * (SAMPLES / TAU), base = Math.floor(at);
  const from = rim[base & (SAMPLES - 1)].reach, to = rim[(base + 1) & (SAMPLES - 1)].reach;
  return from + (at - base) * (to - from);
}

export const mistReach = (radius: number, dx: number, dz: number): number =>
  radius * mistEdge(Math.atan2(dz, dx));

// Bound the lag on a dash so the hero stays in clear air.
function follow(point: typeof clearing, x: number, z: number, decay: number, limit: number): void {
  const dx = point.x - x, dz = point.z - z;
  const keep = Math.min(decay, limit / Math.max(0.001, Math.hypot(dx, dz)));
  point.x = x + dx * keep;
  point.z = z + dz * keep;
}

/** Wind in metres per second. Each layer samples the room minus its own travel. */
export const WIND = [{ x: 0.31, z: 0.12 }, { x: 0.48, z: -0.16 }] as const;

/** The opening follows promptly. Only the thin wisps linger where he just stood. */
export function driftMist(time: number, x: number, z: number, radius: number, fresh: boolean): void {
  const dt = Math.max(0, time - lastTime);
  const reset = fresh || time < lastTime || Math.hypot(clearing.x - x, clearing.z - z) > radius;
  if (!reset && !dt) return;
  lastTime = time;
  follow(clearing, x, z, reset ? 0 : Math.exp(-dt * 15), 0.65);
  follow(wisps, x, z, reset ? 0 : Math.exp(-dt * 5), 1.5);

  // Sample the air at the nominal rim, never at last frame's displaced rim (feedback makes it shiver).
  let sum = 0;
  for (const ray of rim) {
    const px = clearing.x + radius * ray.x, pz = clearing.z + radius * ray.z;
    const broad = banks((px - time * WIND[0].x) / 64, (pz - time * WIND[0].z) / 64);
    const fine = curls((px - time * WIND[1].x) / 64, (pz - time * WIND[1].z) / 64);
    ray.reach = 0.38 * broad + 0.15 * fine;
    sum += ray.reach;
  }
  // Dense parts of the room should change the shape without shrinking the clearing.
  const mean = sum / SAMPLES;
  for (const ray of rim) ray.reach = 1 + Math.max(-0.22, Math.min(0.22, ray.reach - mean));
  revision++;
}
