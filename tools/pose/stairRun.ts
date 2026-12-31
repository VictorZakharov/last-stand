// A repeatable flight of Hall steps in the pose studio. The fixed marks are
// for judging take-off and landing before connecting the gait to steering.
import { LitMaterial, Mesh, Node, Quat, Vec3 } from '../../src/engine/api/index.ts';
import { box } from '../../src/engine/api/shapes/index.ts';
import { STEP_RISE, TERRACE } from '../../src/data/village';
import { clamp, lerp, smooth } from '../../src/util';
import { clampAnkle } from '../../src/entities/models/anatomy';
import { reachArm, type Joints } from '../../src/entities/models/rig';
import type { FootShape } from '../../src/entities/models/ik';
import { HZ } from './runCourse';

const count = Math.round(TERRACE.high / STEP_RISE);
const run = (TERRACE.stairFoot - TERRACE.front) / count;
const rise = STEP_RISE;
const top = count / 2, edge = top + 3, bottom = edge + count;
const level = 0.98;
const stride = 15 / HZ;
const quick = 12.5 / HZ;
const right = new Vec3(1, 0, 0);
const ease = (x: number) => smooth(clamp(x, 0, 1));

/** A contact number names the centre of the tread under the ball of the foot.
 * Two treads per push going up, one per landing coming down. */
function mark(n: number) {
  const up = clamp(n, 0, top);
  const down = clamp(n - edge, 0, count);
  const flat = n - up - down;
  const y = (2 * up - down) * rise;
  const z = (2 * up + down) * run + flat * level;
  return { z, y };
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

/** Lift the heel around a stationary toe, then carry that toe over the lip.
 * The heel comes under him early going up. Going down, reach over the edge
 * before unfolding the knee, and accept weight on the front of the sole. */
function sole(s: number, side: number, shape: FootShape, scale: number) {
  const n = 2 * Math.floor((s - side) / 2) + side;
  const a = mark(n), b = mark(n + 2), age = s - n;
  const up = b.y > a.y, down = b.y < a.y;
  const support = up ? 0.74 : down ? 0.7 : 0.69;
  const t = clamp((age - support) / (2 - support), 0, 1);
  const progress = ease(t + (down ? 0.078 : -0.1) * Math.sin(Math.PI * t));
  const travel = b.z - a.z;
  const peak = up ? 0.91 : down ? 0.7 : 1.08;
  const toeIn = (k: number) => k > edge && k <= bottom ? 0.23 : 0.1;
  const release = peak * ease((age - 0.28) / (support + 0.21 - 0.28));
  const pitch = toeIn(n) * (1 - ease(age / 0.3)) + release * (1 - ease((t - 0.2) / (down ? 0.76 : 0.61)))
    + toeIn(n + 2) * ease((t - 0.77) / 0.23);
  const arc = Math.sin(Math.PI * t);
  const high = lerp(a.y, b.y, ease(t + (up ? 0.22 : down ? -0.23 : 0) * arc));
  // The way down has a riser at the heel. Put the heel just past it,
  // allowing the toe to project beyond the lip. Roll over the lip itself.
  const onEdge = (k: number) => k >= edge && k <= bottom ? 1 : 0;
  const lip = lerp(onEdge(n), onEdge(n + 2), progress);
  const ball = run - 0.045 - shape.heel * scale;
  const pivot = new Vec3(0, -shape.sole * scale, lerp(shape.toe * scale, ball, lip));
  const point = new Vec3(side ? -0.11 : 0.11, high + (up ? 0.116 : down ? 0.066 : 0.088) * arc ** 2,
    a.z + travel * progress + lerp(0.105, run / 2, lip));
  const rotation = new Quat().setFromAxisAngle(right, pitch);
  const target = point.clone().sub(pivot.clone().applyQuaternion(rotation));
  return { target, point, rotation, pivot, t };
}

/** Solve in the hips' frame after posing the torso and the carried load. */
export function runFlight(j: Joints, soles: FootShape[], clock: ReturnType<typeof stairTime>) {
  const { s, z, y } = clock;
  const climb = ease(s + 1.2) * (1 - ease(s - top + 0.5));
  const descend = ease(s - edge + 1) * (1 - ease(s - bottom));
  const scale = j.root.getWorldScale(new Vec3()).y;
  const press = Math.cos(2 * Math.PI * (s - 0.22));
  const reach = (j.P.thighL + j.P.shinL) * scale;
  const steps = soles.map((shape, i) => sole(s, i, shape, scale));
  j.root.position.set(0, y, z);
  const hips = j.hips.getWorldPosition(new Vec3());
  const neck = j.neck.getWorldPosition(new Vec3()).sub(hips);
  const pitch = (13 + 9 * climb - 4 * descend) * Math.PI / 180;
  const correction = pitch - Math.atan2(neck.z, neck.y);
  j.spine.rotation.x += correction * 0.79;
  j.chest.rotation.x += correction * 0.49;
  j.neck.rotation.x -= correction * 0.86;
  j.head.rotation.x += 0.16 * descend - correction * 0.21;
  const h = y + reach * (1.005 + 0.027 * descend) + 0.02 - 0.026 * press;
  j.body.position.y += (h - hips.y) / scale;
  j.body.position.z += (z - hips.z) / scale;
  j.body.position.x += (0.024 * Math.cos((s - 0.25) * Math.PI) - hips.x) / scale;
  const sides = ['L', 'R'] as const;
  for (const [i, side] of sides.entries()) {
    const foot = steps[i];
    const d = j[`thigh${side}`].getWorldPosition(new Vec3()).sub(foot.target);
    const dy = Math.sqrt(Math.max(0, (0.989 * reach) ** 2 - d.x ** 2 - d.z ** 2));
    const extra = Math.max(0, d.y - dy);
    const lift = extra * ease(foot.t * 6) * ease((1 - foot.t) * 6);
    foot.target.y += lift;
    foot.point.y += lift;
    j.body.position.y -= (extra - lift) / scale;
  }
  const inverse = j.hips.getWorldQuaternion(new Quat()).invert();
  for (const [i, side] of sides.entries()) {
    const { target, rotation, pivot, point } = steps[i];
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    const pole = new Vec3(i ? -0.08 : 0.08, 0, 1).applyQuaternion(inverse);
    for (let pass = 0; pass < 3; pass++) {
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(target), pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(rotation));
      if (!clampAnkle(ankle.quaternion, i === 0, true)) break;
      ankle.getWorldQuaternion(rotation);
      target.copy(point).sub(pivot.clone().applyQuaternion(rotation));
    }
  }
}
