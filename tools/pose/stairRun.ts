// A repeatable flight of Hall steps in the pose studio. The fixed marks are
// for judging take-off and landing before connecting the gait to steering.
import { LitMaterial, Mesh, Node } from '../../src/engine/api/index.ts';
import { box } from '../../src/engine/api/shapes/index.ts';
import { STEP_RISE, TERRACE } from '../../src/data/village';
import { clamp, smooth } from '../../src/util';
import { runFlight as poseFlight } from '../../src/entities/models/stairRun';
import type { Joints } from '../../src/entities/models/rig';
import type { FootShape } from '../../src/entities/models/ik';
import { HZ } from './runCourse';

const count = Math.round(TERRACE.high / STEP_RISE);
const run = (TERRACE.stairFoot - TERRACE.front) / count;
const rise = STEP_RISE;
const top = count / 2, edge = top + 3, bottom = edge + count;
const level = 0.98;
const stride = 15 / HZ;
const quick = 12.5 / HZ;
const ease = (x: number) => smooth(clamp(x, 0, 1));

/** A contact number names the centre of the tread under the ball of the foot.
 * Two treads per push going up, one per landing coming down. */
function mark(n: number) {
  const up = clamp(n, 0, top);
  const down = clamp(n - edge, 0, count);
  const flat = n - up - down;
  const y = (2 * up - down) * rise;
  const z = (2 * up + down) * run + flat * level;
  return { z, y, lip: n >= edge && n <= bottom, toeIn: n > edge && n <= bottom };
}

/** Ease the travel over the break of slope without moving any support point. */
function path(s: number) {
  const n = Math.round(s), f = s - n + 0.5;
  const a = mark(n - 1), b = mark(n), c = mark(n + 1);
  const along = (x: number, y: number, z: number) => y + 0.5 * ((x - y) * (1 - f) ** 2 + (z - y) * f * f);
  return { y: along(a.y, b.y, c.y), z: along(a.z, b.z, c.z) };
}

const upStart = run / 2;
const downStart = mark(edge).z + run / 2;
/** Height of the tread under a heel or toe, for its contact shadow. */
export function stairHeight(z: number) {
  const climbed = clamp(Math.floor((z - upStart) / run) + 1, 0, count);
  const descended = clamp(Math.floor((z - downStart) / run) + 1, 0, count);
  return (climbed - descended) * rise;
}

/** Flat tops, dark risers and a contrasting strip at each lip for reading the soles. */
export function stairFloor() {
  const mesh = new Node();
  const faces = [0x596979, 0xa1aeb2, 0x96a4ac, 0xdbc79e].map(color => new LitMaterial({ color, roughness: 0.9 }));
  const cube = box(1, 1, 1);
  function block(y: number, z: number, depth: number, h: number, face: number) {
    const part = new Mesh(cube, faces[face]);
    part.scale.set(1.6, h, depth);
    part.position.set(0, y - h / 2, z + depth / 2);
    mesh.add(part);
  }
  const firstTop = upStart + (count - 1) * run;
  const lastStep = downStart + (count - 1) * run;
  const ends = [-12, ...Array.from({ length: count }, (_, i) => upStart + i * run),
    ...Array.from({ length: count }, (_, i) => downStart + i * run), lastStep + 12];
  for (let i = 1; i < ends.length; i++) {
    const z = ends[i - 1], depth = ends[i] - z;
    const y = stairHeight(z + depth / 2);
    block(y - 0.036, z, depth, y + 0.32, 0);
    block(y, z, depth, 0.036, 1 + i % 2);
    if (z >= upStart && z <= firstTop) block(y + 0.001, z, 0.022, 0.003, 3);
    if (ends[i] >= downStart && ends[i] <= lastStep) block(y + 0.001, ends[i] - 0.022, 0.022, 0.003, 3);
  }
  return {
    mesh,
    dispose() {
      cube.dispose();
      faces.forEach(m => m.dispose());
    },
  };
}

/** Use a shorter interval for consecutive steps down than for the double steps up. */
export function stairTime(seconds: number) {
  const downAt = stride * (edge + 2);
  const s = seconds < downAt ? seconds / stride - 2 : edge + (seconds - downAt) / quick;
  const body = path(s - 0.34);
  const speed = (path(s - 0.33).z - path(s - 0.35).z) / (0.02 * (seconds < downAt ? stride : quick));
  return { s, ...body, speed, phase: (s + 24.58) * Math.PI };
}

/** The same leg solve as in play, following the complete studio course. */
export function runFlight(j: Joints, soles: FootShape[], clock: ReturnType<typeof stairTime>) {
  const { s, z, y } = clock;
  const climb = ease(s + 1.2) * (1 - ease(s - top + 0.5));
  const descend = ease(s - edge + 1) * (1 - ease(s - bottom));
  j.root.position.set(0, y, z);
  poseFlight(j, soles, { s, z, y, dir: 1, climb, descend, mark, run });
}
