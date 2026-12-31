// Position in road space, s the way each front faces along X. Keeping the
// footprints here lets the walk, the timberwork and the trees agree.
import { mulberry } from '../util.ts';

export interface RoadSite { x: number; z: number; s: number }
export const CROFT = { x: -14.35, z: 64.5, s: 1 };
export const HALT = { x: 14.35, z: 73.8, s: -1 };
export const SNAG = { x: -9.8, z: 43.2, s: 1 };
export const SCREE = { x: 0.75, z: 12.2, s: -1 };

export const atSite = ({ x, z, s }: RoadSite, across: number, out: number) =>
  ({ x: x + out * s, z: z - across * s });

export const ELDER = atSite(CROFT, 0.88, 3.72);
export const STAFF = atSite(CROFT, 0.56, 4.19);
export const GRINDER = { ...atSite(CROFT, 1.52, 4.16), y: 1.055 };
export const PORCH = { post: 1.43, front: 3.38, high: 2.34 };
export const STUMP = { u: -2.63, v: 3.38, r: 0.364 };
export const HALT_BENCH = -1.39;

// Keep the original sequence of stone faces, broken boards and rubble.
// The board centres and pitch also place the rain shadow and runoff.
export function brokenBay() {
  const rng = mulberry(22);
  const stones = Array.from({ length: 11 + 2 * 7 }, () => ({ rough: rng(), turn: 0.17 * rng() }));
  const boards = Array.from({ length: 10 }, (_, k) => {
    const length = 1 + rng() * 1.14;
    return { length, width: 0.381, thick: 0.09, pitch: 0.397,
      u: 2.93 - length * 0.46, v: -1.74 + k * 0.384, base: 2.45 + length * 0.192 };
  });
  return { stones, boards, rng };
}

export function clearing(x: number, z: number, extra = 0) {
  return (Math.abs(z - CROFT.z) < 4.36 + extra && x < -6 && x > CROFT.x - 2.65 - extra)
    || (Math.abs(z - HALT.z) < 3.82 + extra && x > 7 && x < HALT.x + 2.5 + extra)
    || (Math.abs(z - SNAG.z) < 2.9 + extra && Math.abs(x - SNAG.x) < 1.37 + extra)
    || (Math.abs(z - SCREE.z) < 2 + extra && Math.abs(x - SCREE.x) < 1.4 + extra);
}

export const doorPath = (x: number, z: number) => {
  if (x < CROFT.x + 1.95 || x > 0 || Math.abs(z - CROFT.z) > 3) return 0;
  const d = Math.abs(z - CROFT.z - 0.43 * Math.sin((x - CROFT.x - 2) * 0.51));
  const v = Math.min(1, Math.max(0, (1.13 - d) / 0.74));
  return 0.84 * v * v * (3 - 2 * v);
};

// The house is closed. The old halt can be entered through the missing
// front wall, with room to walk up to the back hearth.
export function roadsideStops() {
  const stops: { x: number; z: number; r: number; h: number; aloft: false }[] = [];
  function circle(site: RoadSite, u: number, v: number, r: number, h: number) {
    stops.push({ ...atSite(site, u, v), r, h, aloft: false });
  }
  function row(site: RoadSite, u: number, v: number, du: number, dv: number, r: number, h: number) {
    const n = Math.ceil(Math.hypot(du, dv) / (1.12 * r));
    for (let i = 0; i <= n; i++) circle(site, u + du * i / n, v + dv * i / n, r, h);
  }
  for (const side of [-1, 1]) {
    row(CROFT, -2.67, side * 1.79, 5.34, 0, 0.578, 3.18);
    row(CROFT, side * 2.66, -1.45, 0, 2.9, 0.578, 3.18);
    row(CROFT, side * 1.96, 4.53, side * 1.9, 0, 0.19, 0.96);
    row(CROFT, side * 3.86, 2.77, 0, 1.59, 0.19, 0.96);
    circle(CROFT, side * PORCH.post, PORCH.front, 0.19, PORCH.high);
    row(CROFT, side * 1.43, 2.44, side * 0.92, 0, 0.21, 0.96);
  }
  row(CROFT, -3.4, -1.22, 0, 1.86, 0.47, 1.12);
  circle(CROFT, STUMP.u, STUMP.v, STUMP.r, 0.71);
  row(CROFT, STUMP.u - 0.28, STUMP.v, -0.35, 0, 0.072, 1.11);
  row(CROFT, 2.23, 3.23, 1.21, 0, 0.31, 0.39);
  row(CROFT, 2.23, 3.76, 1.21, 0, 0.31, 0.39);
  stops.push({ ...ELDER, r: 0.38, h: 1.76, aloft: false });
  stops.push({ ...STAFF, r: 0.086, h: 1.34, aloft: false });
  stops.push({ ...GRINDER, r: 0.329, h: 1.32, aloft: false });
  stops.push({ ...GRINDER, x: GRINDER.x + 0.302, r: 0.143, h: 1.32, aloft: false });
  stops.push({ x: GRINDER.x, z: GRINDER.z + 0.344, r: 0.16, h: 1.2, aloft: false });
  row(HALT, -2.6, -1.81, 5.2, 0, 0.31, 2.22);
  row(HALT, -2.65, -1.48, 0, 3.14, 0.29, 1.18);
  row(HALT, 2.65, -1.48, 0, 3.14, 0.29, 1.42);
  row(HALT, -0.68, -1.31, 1.36, 0, 0.51, 3.81);
  circle(HALT, 2.64, 1.78, 0.24, 2.88);
  row(HALT, HALT_BENCH, -1, 0, 2.1, 0.36, 0.51);
  circle(SNAG, 1.32, 0, 0.65, 3.86);
  row(SNAG, -2.33, 0, 2.88, 0, 0.42, 0.81);
  circle(SCREE, 0, -0.24, 1.34, 1.82);
  circle(SCREE, -1.41, 0.15, 0.67, 0.82);
  circle(SCREE, 1.34, 0.18, 0.58, 0.68);
  return stops;
}
