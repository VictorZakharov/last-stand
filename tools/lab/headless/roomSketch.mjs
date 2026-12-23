// `lab roomsketch`: a house's room built in Node by the game's own modules and sketched there in seconds, with no
// browser, no engine and no turn at the shared PC's GPU: each triangle in its material's plain colour, lit by the way
// it faces, from any eye, or from above with everything over a height taken off. For shaping a room's plan and finding
// what stops it being built; how it truly looks is the game's own frame's (`lab houses`).
import { createCanvas } from '@napi-rs/canvas';
import { gameHost } from './host.mjs';
import { startEngine } from './engine.mjs';

/** a sketch's size (px), and the nearest a perspective one draws (m) */
const SIZE = { width: 960, height: 600 };
const NEAREST = 0.05;
/** which way the light comes from, and how light what faces away is left */
const LIGHT = [0.35, 0.8, 0.5];
const DARKEST = 0.45;

/** Each yielded promise of a build's steps waited for, its result returned. */
async function stepsDone(steps) {
  for (;;) {
    const next = steps.next();
    if (next.done) return next.value;
    if (next.value) await next.value;
  }
}

/** Whether `node` and all it stands in are shown. */
function shown(node) {
  for (let at = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** A material's plain colour (0..255 a channel), as the eye reads it. */
function plainColour(material) {
  const { r, g, b } = material.color ?? { r: 0.6, g: 0.6, b: 0.6 };
  return [r, g, b].map((part) => 255 * Math.min(1, Math.max(0, part)) ** (1 / 2.2));
}

/** Every shown triangle under `group`: its corners in the room's frame (nine numbers) and its shaded colour. */
export function trianglesOf(group, api) {
  const triangles = [];
  const corner = new api.Vec3();
  group.updateMatrixWorld(true);
  group.traverse((mesh) => {
    if (!mesh.isMesh || !shown(mesh)) return;
    const { position } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const materials = [mesh.material].flat();
    const count = index ? index.count : position.count;
    const parts = mesh.geometry.groups.length && materials.length > 1
      ? mesh.geometry.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const part of parts) {
      const colour = plainColour(materials[part.materialIndex ?? 0] ?? materials[0]);
      const end = Math.min(count, part.start + part.count);
      for (let at = part.start; at + 2 < end; at += 3) {
        const corners = [];
        for (let k = 0; k < 3; k++) {
          corner.fromBufferAttribute(position, index ? index.getX(at + k) : at + k).applyMatrix4(mesh.matrixWorld);
          corners.push(corner.x, corner.y, corner.z);
        }
        triangles.push({ corners, colour: shaded(corners, colour) });
      }
    }
  });
  return triangles;
}

/** `colour` lit by the way the triangle `c` faces. */
function shaded(c, colour) {
  const u = [c[3] - c[0], c[4] - c[1], c[5] - c[2]];
  const v = [c[6] - c[0], c[7] - c[1], c[8] - c[2]];
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const long = Math.hypot(...normal) || 1;
  const facing = Math.abs(normal.reduce((sum, part, k) => sum + (part / long) * LIGHT[k], 0));
  return colour.map((part) => part * (DARKEST + (1 - DARKEST) * Math.min(1, facing)));
}

/** Points put on a sketch from `eye` toward `at`, `fov` degrees tall: [x, y, 1 / how far], or null behind the eye. */
function perspective(eye, at, fov) {
  const unit = (v) => v.map((part) => part / Math.hypot(...v));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ahead = unit(at.map((part, k) => part - eye[k]));
  const right = unit(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const scale = SIZE.height / 2 / Math.tan((fov * Math.PI) / 360);
  const along = (v, x, y, z) => v[0] * (x - eye[0]) + v[1] * (y - eye[1]) + v[2] * (z - eye[2]);
  return (x, y, z) => {
    const far = along(ahead, x, y, z);
    if (far < NEAREST) return null;
    const near = 1 / far;
    return [SIZE.width / 2 + along(right, x, y, z) * scale * near, SIZE.height / 2 - along(up, x, y, z) * scale * near, near];
  };
}

/** Points put on a plan `half` metres each way (the room's frame, its back wall at the top): higher is nearer. */
function plan(half) {
  const scale = SIZE.height / 2 / half;
  return (x, y, z) => [SIZE.width / 2 + x * scale, SIZE.height / 2 + z * scale, y + 100];
}

/** `triangles` drawn as `put` places them, each nearer one over the last. */
function drawn(triangles, put) {
  const { width, height } = SIZE;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const nearest = new Float32Array(width * height);
  for (let at = 3; at < image.data.length; at += 4) image.data[at] = 255;
  for (const { corners: c, colour } of triangles) {
    const [a, b, d] = [0, 3, 6].map((at) => put(c[at], c[at + 1], c[at + 2]));
    if (!a || !b || !d) continue;
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    const left = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]) - 0.5));
    const right = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], d[0]) - 0.5));
    const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]) - 0.5));
    const bottom = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], d[1]) - 0.5));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const ofB = ((px - a[0]) * (d[1] - a[1]) - (py - a[1]) * (d[0] - a[0])) / area;
        const ofD = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        if (ofB < 0 || ofD < 0 || ofB + ofD > 1) continue;
        const near = a[2] + ofB * (b[2] - a[2]) + ofD * (d[2] - a[2]);
        const at = y * width + x;
        if (near <= nearest[at]) continue;
        nearest[at] = near;
        image.data.set(colour, at * 4);
      }
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** What a body is kept off, drawn over a plan: a circle each, those of the floor `aloft` alone. */
function obstaclesOver(canvas, obstacles, put, aloft) {
  const context = canvas.getContext('2d');
  context.strokeStyle = '#ff40c0';
  for (const { x, z, r, aloft: floor } of obstacles) {
    if (floor !== undefined && floor !== aloft) continue;
    const [px, py] = put(x, 0, z);
    context.beginPath();
    context.arc(px, py, put(x + r, 0, z)[0] - px, 0, Math.PI * 2);
    context.stroke();
  }
}

/**
 * Room `id` built and sketched: a plan with everything over each of `cuts` taken off (m), and the view of each of
 * `eyes` (`{ eye, at, fov }`).
 * @returns {Promise<{ lines: string[], sketches: { name: string, canvas: object }[] }>}
 */
export async function roomSketch(id, { cuts, eyes }) {
  const host = await gameHost({ width: 1280, height: 720 });
  try {
    document.cookie = 'last-stand-quality=high';
    await host.load('/src/ui/overlay/glyphs.ts');
    await startEngine(host.load);
    const api = await host.load('/src/engine/api/index.ts');
    const { BUILT_APART } = await host.load('/src/world/roomWorker.ts');
    const houses = await host.load('/src/world/houses.ts');
    const { HOUSES } = await host.load('/src/data/houses.ts');
    // (built on this thread: the game builds it in a worker, `src/world/roomWorker.ts`)
    BUILT_APART.delete(id);
    const room = (await stepsDone(houses.sceneSteps(id)))[id];
    const triangles = trianglesOf(room.group, api);
    const half = Math.max(...HOUSES[id].half) + 2;
    const sketches = cuts.map((cut) => {
      const put = plan(half);
      const under = triangles.filter(({ corners: c }) => Math.max(c[1], c[4], c[7]) < cut);
      const canvas = drawn(under, put);
      obstaclesOver(canvas, room.obstacles, put, cut > 3.5);
      return { name: `plan under ${cut} m`, canvas };
    });
    for (const { eye, at, fov } of eyes) {
      sketches.push({ name: `from ${eye.join(' ')} to ${at.join(' ')}`, canvas: drawn(triangles, perspective(eye, at, fov)) });
    }
    const lights = [];
    room.group.traverse((node) => { if (node.isPointLight) lights.push(node); });
    const lines = [`${id}: ${triangles.length} triangles, ${lights.length} point lights, ${room.obstacles.length} circles kept off`];
    return { lines, sketches };
  } finally {
    await host.close?.();
  }
}
