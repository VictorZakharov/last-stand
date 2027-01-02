// The highland sheet surrounds the whole castle in the view from the parapet. When the real forest
// is drawn beside the bridge, its floor replaces just the corresponding patch of the pass.
import { GATE } from '../../../data/castlePlan.ts';
import { BANK, EAST_SILL, roadLimits, roadX } from '../../../data/wagon.ts';
import type { Node } from '../../../engine/api/index.ts';
import { bridgeRow, roadHeight } from '../../wagonRelief.ts';

const dx = GATE.x - roadX(roadLimits.far), dz = BANK - roadLimits.far;
const left = dx + roadLimits.left, right = dx + roadLimits.right, south = dz + roadLimits.near;
const shoulder = dx + roadX(EAST_SILL);
const slant = (x: number, z: number) => (z - dz - EAST_SILL) * 0.6 - (x - shoulder) * 0.8;
const outside = (x: number, z: number) => Math.max(left - x, x - right, BANK - z, z - south, slant(x, z));
const stations = bridgeRow.map(x => x + dx);
const heights = bridgeRow.map(x => roadHeight(x, roadLimits.far));
const EPS = 1e-6;

/** The sloping strip between the two meshes. Keep the river and the walk through the piers level. */
function apron(x: number, z: number) {
  return z <= BANK ? Math.max(0, Math.min(11, (Math.abs(x - GATE.x) - 7) * 0.4)) : 11;
}

/** The adjoining forest supplies its own trees, stones and buildings. */
function overRoad(x: number, z: number) {
  return outside(x, z) <= apron(x, z) + 1;
}

/** Keep separate runs of instances. Never leave the mountain trees suspended over the forest trail. */
export function* roadGroups<T extends { x: number; z: number }>(rows: T[]) {
  const stay: T[] = [], pass: T[] = [];
  for (const row of rows) (overRoad(row.x, row.z) ? pass : stay).push(row);
  if (stay.length) yield [stay, false] as const;
  if (pass.length) yield [pass, true] as const;
}

/** Set up on the page, after the worker's two sets of surfaces are installed. */
export function bindRoad(group: Node) {
  const parts: Node[] = [];
  let joined = false;
  const add = (node: Node) => {
    if (typeof node.userData.roadPart !== 'boolean') return;
    parts.push(node);
    node.visible = joined === node.userData.roadPart;
  };
  group.traverse(add);
  group.userData.joinedRoad = (on: boolean) => {
    joined = on;
    for (const node of parts) node.visible = joined === node.userData.roadPart;
  };
  return add;
}

// The road is level along its sides. Across the bank follow the actual chords of its first row,
// not the analytic noise between them (the high ridges out to either side have a much wider pitch).
function bankHeight(x: number) {
  if (x <= left || x >= right) return 0;
  const hi = stations.findIndex(at => at >= x), lo = hi - 1;
  const t = (x - stations[lo]) / (stations[hi] - stations[lo]);
  return heights[lo] + t * (heights[hi] - heights[lo]);
}

type Buffers = { position: Float32Array; normal: Float32Array; uv: Float32Array; color: Float32Array };
type Plane = (x: number, z: number) => number;
const planes: Plane[] = [(_, z) => BANK - z, x => left - x, x => x - right, (_, z) => z - south, slant];

/** Cut the faces of one sector against the five straight sides of the adjoining ground. Keep intact
 * triangles indexed as before. Only the crossed triangles need extra vertices. */
export function cutHighland(source: Buffers, original: number[]) {
  const p = source.position;
  if (!p.some((z, i) => i % 3 === 2 && outside(p[i - 2], z) < 12)) return;
  const at = Array.from(p), normal = Array.from(source.normal);
  const uv = Array.from(source.uv), color = Array.from(source.color);
  const faces: number[] = [];
  const x = (i: number) => at[3 * i], z = (i: number) => at[3 * i + 2];
  const between = (a: number, b: number, t: number) => {
    const id = at.length / 3;
    for (const [tape, n] of [[at, 3], [normal, 3], [uv, 2], [color, 4]] as const) {
      for (let j = 0; j < n; j++) tape.push(tape[n * a + j] * (1 - t) + tape[n * b + j] * t);
    }
    return id;
  };
  function lay(poly: number[]) {
    if (poly.length < 3) return;
    // A bank edge can span several road vertices. Fan from a point off the edge so each chord
    // gets a real triangle and neither coarse ground nor a long strip leaves a hairline gap.
    if (poly.some(i => Math.abs(z(i) - BANK) < EPS)) {
      const apex = poly.findIndex(i => Math.abs(z(i) - BANK) >= EPS);
      if (apex < 0) return;
      poly = [...poly.slice(apex), ...poly.slice(0, apex)];
      for (let k = 1; k + 1 < poly.length; k++) {
        const a = poly[k], b = poly[k + 1];
        if (Math.abs(z(a) - BANK) >= EPS || Math.abs(z(b) - BANK) >= EPS) continue;
        const split = stations.filter(v => v > Math.min(x(a), x(b)) + EPS && v < Math.max(x(a), x(b)) - EPS);
        if (x(a) > x(b)) split.reverse();
        poly.splice(k + 1, 0, ...split.map(v => between(a, b, (v - x(a)) / (x(b) - x(a)))));
        k += split.length;
      }
    }
    for (let i = 2; i < poly.length; i++) faces.push(poly[0], poly[i - 1], poly[i]);
  }
  for (let k = 0; k < original.length; k += 3) {
    let inside = [original[k], original[k + 1], original[k + 2]];
    for (const edge of planes) {
      const d = inside.map(i => edge(x(i), z(i)));
      if (d.every(v => v <= EPS)) continue;
      if (d.every(v => v >= -EPS)) {
        lay(inside);
        break;
      }
      const part: number[] = [], rest: number[] = [];
      for (let j = 0; j < inside.length; j++) {
        const next = (j + 1) % inside.length;
        if (d[j] >= -EPS) part.push(inside[j]);
        if (d[j] <= EPS) rest.push(inside[j]);
        if (d[j] * d[next] < 0 && Math.min(Math.abs(d[j]), Math.abs(d[next])) > EPS) {
          const i = between(inside[j], inside[next], d[j] / (d[j] - d[next]));
          part.push(i);
          rest.push(i);
        }
      }
      lay(part);
      inside = rest;
    }
  }
  for (let i = 0; i < at.length / 3; i++) {
    const d = outside(x(i), z(i)), wide = apron(x(i), z(i));
    if (d > Math.max(EPS, wide) || d < -EPS) continue;
    const bank = z(i) <= BANK + EPS;
    const level = bank ? bankHeight(x(i)) : 0;
    const t = d <= EPS ? 1 : 1 - d / wide;
    const mix = t * t * (3 - 2 * t);
    const rise = level - at[3 * i + 1];
    at[3 * i + 1] += mix * rise;
    // The pass used to keep lighting for the old hills after grading
    // them down to the river. Blend across the bank's actual chords and
    // include the slope of the ramp up to the lip (d = BANK - z).
    if (bank && x(i) > left && x(i) < right) {
      const nx = (bankHeight(x(i) - 0.5) - bankHeight(x(i) + 0.5)) * mix;
      const nz = wide ? -6 * t * (1 - t) * rise / wide : 0;
      const keep = (1 - mix) / Math.max(0.01, normal[3 * i + 1]);
      const a = nx + keep * normal[3 * i], b = nz + keep * normal[3 * i + 2];
      const scale = 1 / Math.hypot(a, 1, b);
      normal[3 * i] = a * scale;
      normal[3 * i + 1] = scale;
      normal[3 * i + 2] = b * scale;
    }
  }
  return { position: new Float32Array(at), normal: new Float32Array(normal), color: new Float32Array(color),
    uv: new Float32Array(uv), faces };
}
