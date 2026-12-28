// The floor broken and heaved up: cracks lit as the break runs along them, slabs of the paving thrown up beside them, and what's
// blown out as it passes. Wrath's slam breaks it round his fists (fx/wrathBreaks.ts), Thunder Crescent down its lane, Bull Rush
// under his boots and ahead of his stop, Iron Bellow round where he stands: each says where its cracks and slabs are.
import {
  Euler, floats, Geometry, InstancedMesh, LitMaterial, Mat4, Mesh, Quat, Vec3,
} from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { rand, TAU } from '../util';
import { groundHeight } from '../world/ground';
import { BREAKS, crackMesh, jet, type BreakLight, type Joint, type tonguesOf } from './brokenFloor';
import { addEffect } from './effects';
import { col, particles } from './particles';
import { rockBump } from './rubbleGeo';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const HEAVED = tunable('heavedFloor', {
  /** how high a slab is thrown up (m), how long it stands before it sinks and how long it takes (s) */
  heaves: 0.34, stands: 0.75, sinks: 0.5,
});

let plate: Geometry | null = null;
/** A broken slab of the floor, a metre across: worn dark on top, its broken edges fresh and pale. */
function plateShape(): Geometry {
  if (plate) return plate;
  const rim = [[-0.52, -0.3], [0.1, -0.5], [0.5, -0.22], [0.34, 0.4], [0.02, 0.28], [-0.36, 0.5]] as const;
  const xyz: number[] = [], uv: number[] = [], shade: number[] = [], top = (z: number): number => 0.07 - 0.04 * z;
  const face = (tone: number, ...points: (readonly [number, number, number])[]): void => {
    for (const [x, y, z] of points) { xyz.push(x, y, z); uv.push(0.6 * (x + y), 0.6 * (z - y)); shade.push(tone, tone, tone); }
  };
  for (const [i, [x, z]] of rim.entries()) {
    const [nx, nz] = rim[(i + 1) % rim.length];
    face(0.62, [0, top(0) + 0.015, 0], [nx, top(nz), nz], [x, top(z), z]);
    face(1, [x, top(z), z], [nx, top(nz), nz], [nx * 0.86, -0.12, nz * 0.86]);
    face(1, [x, top(z), z], [nx * 0.86, -0.12, nz * 0.86], [x * 0.86, -0.12, z * 0.86]);
    face(0.8, [0, -0.14, 0], [x * 0.86, -0.12, z * 0.86], [nx * 0.86, -0.12, nz * 0.86]);
  }
  const shape = new Geometry();
  shape.setAttribute('position', floats(xyz, 3));
  shape.setAttribute('uv', floats(uv, 2));
  shape.setAttribute('color', floats(shade, 3));
  shape.computeVertexNormals();
  shape.userData.shared = true;
  return plate = shape;
}

let grain: ReturnType<typeof rockBump> | null = null;
function plateMesh(count: number) {
  const stone = new LitMaterial({ color: 0x5a544c, roughness: 0.96, metalness: 0, vertexColors: true, bumpMap: grain ??= rockBump(), bumpScale: 0.1 });
  const mesh = new InstancedMesh(plateShape(), stone, count);
  mesh.name = 'wrath plates';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.shared = true;
  return mesh;
}

/** A slab of the paving where the break heaves it up: `ran` how far the break has come by then (m). */
export interface Plate { at: Vec3; turn: Quat; size: Vec3; ran: number; high: number }

const UP = new Vec3(0, 1, 0);
/** A slab `wide` across at (x, z), tipped up on its side nearest what broke it, which lies back along `way`. */
export const plateAt = (x: number, z: number, way: number, ran: number, wide: number): Plate => ({
  at: new Vec3(x, groundHeight(x, z), z), ran, high: HEAVED.heaves * rand(0.55, 1.15),
  turn: new Quat().setFromEuler(new Euler(-rand(0.32, 0.85), way + rand(-0.35, 0.35), rand(-0.28, 0.28), 'YXZ'))
    .multiply(new Quat().setFromAxisAngle(UP, Math.random() * TAU)),
  size: new Vec3(wide, wide * rand(0.8, 1.3), wide * rand(0.75, 1.1)),
});

/** A wall of dust driven out along the floor from `at` over `radius`, all round or `round` so much of it about `heading`: with none,
 *  nothing carried the blow to those it threw. */
export function dustWall(at: Flat, radius: number, many: number, round = TAU, heading = 0): void {
  for (let i = 0; i < many; i++) {
    const way = heading + ((i + rand(0.1, 0.9)) / many - 0.5) * round, x = Math.sin(way), z = Math.cos(way), fast = radius * rand(2.6, 4.2);
    particles.smoke.spawn({
      x: at.x + x * 0.5, y: groundHeight(at.x, at.z) + rand(0.3, 0.5), z: at.z + z * 0.5, vx: x * fast, vy: rand(0.3, 1.4), vz: z * fast,
      life: rand(0.5, 0.95), size: 0.45, sizeEnd: rand(1.2, 1.9), color: col(0x5a4c3e), alpha: 0.5, drag: 3.2,
    });
  }
}

/** A break of the floor: what blows out of it flies from `at`. */
export interface Break {
  at: Flat; lines: readonly Joint[][]; plates: readonly Plate[]; lit: BreakLight;
  /** how fast it runs (m/s), how long its cracks glow (s) and how bright, and how hard it's blown out (a slam's 1) */
  runs: number; glows: number; light: number; strong: number;
  /** whether it's seen through his own eyes, close under them: dimmer */
  eyes: boolean;
  /** the fire standing up out of it, if any does */
  tongues?: ReturnType<typeof tonguesOf>;
}

/** The floor broken as `b` has it. */
export function breakFloor(b: Break): void {
  const { at, lines, plates, lit, runs, glows, tongues } = b, { stands, sinks } = HEAVED, { cools } = BREAKS[lit];
  const cracks = crackMesh(lines, lit), slabs = plates.length ? plateMesh(plates.length) : null;
  const blown = plates.map(() => false);
  const ends = Math.max(0, ...lines.flat().map(({ ran }) => ran)) / runs + 0.1;
  const down = plates.length ? stands + sinks + Math.max(...plates.map(({ ran }) => ran)) / runs : 0;
  G.scene.add(cracks.mesh);
  if (slabs) G.scene.add(slabs);
  const matrix = new Mat4(), place = new Vec3();
  let clock = 0, whole = false;
  addEffect({
    update(dt: number) {
      clock += dt;
      if (!whole) { cracks.lightTo(clock * runs); whole = clock > ends; }
      tongues?.burn(clock, b.eyes ? 0.55 : 1);
      const spent = Math.min(1, clock / glows), left = 1 - spent;
      // (white-hot, then embers: the colours it isn't go first)
      cracks.mesh.material.color.setRGB(left ** cools[0], left ** cools[1], left ** cools[2]);
      cracks.mesh.material.opacity = b.light * (b.eyes ? 0.7 : 1) * (0.25 + 0.75 * Math.exp(-clock * 2.6)) * (1 - spent ** 3);
      for (const [i, one] of plates.entries()) {
        const since = clock - one.ran / runs;
        if (since > 0 && !blown[i]) {
          blown[i] = true;
          const x = one.at.x - at.x, z = one.at.z - at.z, far = Math.hypot(x, z) || 1;
          jet(one.at.x, one.at.z, { x: x / far, z: z / far }, b.strong, lit);
        }
        // (thrown up past where it comes to lie, then settling, then down into the floor again)
        const t = Math.max(0, since), rise = t < 0.09 ? 1.25 * (t / 0.09) : 1 + 0.25 * Math.exp(-(t - 0.09) * 14);
        const gone = Math.min(1, Math.max(0, (t - stands) / sinks));
        place.copy(one.at);
        place.y += -0.55 * one.size.y + (0.35 * one.size.y + one.high) * rise - (one.high + 0.75) * gone * gone;
        slabs!.setMatrixAt(i, matrix.compose(place, one.turn, one.size));
      }
      if (slabs && clock < down + 0.1) slabs.instanceMatrix.needsUpdate = true;
      if (slabs) slabs.visible = clock < down;
      return clock < Math.max(glows, down);
    },
    dispose() {
      G.scene.remove(cracks.mesh);
      cracks.dispose();
      tongues?.dispose();
      if (!slabs) return;
      G.scene.remove(slabs);
      slabs.material.dispose();
      slabs.dispose();
    },
  }).update(0);
}

/** One of each, for the loading screen's warm-up. */
export const breakSamples = (): Mesh[] =>
  [crackMesh([[{ x: 0, z: 0, ran: 0, wide: 0.1 }, { x: 0, z: 1, ran: 1, wide: 0.1 }]]).mesh, plateMesh(1)];
