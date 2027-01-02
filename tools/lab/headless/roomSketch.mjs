// `lab roomsketch`: a house's room built in Node by the game's own modules and sketched there in seconds, with no
// browser, no engine and no turn at the shared PC's GPU: each triangle in its material's plain colour, lit by the way
// it faces, from any eye, or from above with everything over a height taken off. For shaping a room's plan and finding
// what stops it being built; how it truly looks is the game's own frame's (`lab houses`).
import { createCanvas } from '@napi-rs/canvas';
import { gameHost } from './host.mjs';
import { doorSweeps } from './doorSweeps.mjs';
import { hungClear } from './hungClear.mjs';
import { startEngine } from './engine.mjs';
import { flickering, floating } from '../node/modelFaults.mjs';

/** a sketch's size (px), and the nearest a perspective one draws (m) */
const SIZE = { width: 960, height: 600 };
const NEAREST = 0.05;
/** which way the light comes from, and how light what faces away is left */
const LIGHT = [0.35, 0.8, 0.5];
const DARKEST = 0.45;

/** what a face seen from behind is drawn in: the game leaves it out, and what's past it shows through */
const FROM_BEHIND = [255, 0, 255];
/** how many of a view's pixels may show a thing's back before it's a problem: a sliver at an edge is no hole */
const BEHIND_MOST = 12;

/** how near two faces stand to be in one place, a share of how far off they are */
const SAME_PLACE = 2e-4;

/** the least two surfaces in one plane share before they're said to flicker (m²) */
const FLICKER_LEAST = 2e-4;
/** how near a box's side a patch isn't judged (m): what covers it may stand outside the box, unread */
const BOX_EDGE = 0.25;
/** what a fault's canary plants is painted */
const PLANTED = 'planted';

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

/** A material's plain colour (0..255 a channel), as the eye reads it, times `tint` (light, its triangle's own). */
function plainColour(material, tint = [1, 1, 1]) {
  const { r, g, b } = material.color ?? { r: 0.6, g: 0.6, b: 0.6 };
  return [r * tint[0], g * tint[1], b * tint[2]].map((part) => 255 * Math.min(1, Math.max(0, part)) ** (1 / 2.2));
}

/** What `mesh` is called where it stands: its own name, or that of the first thing with one it hangs from. */
function calledOf(mesh, material) {
  let named = mesh;
  while (named && !named.name) named = named.parent;
  return [named?.name, material.name].filter(Boolean).join(', ') || 'unnamed';
}

/** Which of its faces `material` draws of a mesh placed by `matrix`: 1 its fronts, -1 its backs, 0 both. */
function facesOf(material, matrix, api) {
  if (material.side === api.DoubleSide) return 0;
  const way = material.side === api.BackSide ? -1 : 1;
  return matrix.determinant() < 0 ? -way : way;
}

/** Every shown triangle under `group`: its corners in the room's frame (nine numbers), its shaded colour,
 *  which side of it is drawn (`facesOf`) and what it's part of. */
export function trianglesOf(group, api) {
  const triangles = [];
  const corner = new api.Vec3();
  group.updateMatrixWorld(true);
  group.traverse((mesh) => {
    if (!mesh.isMesh || !shown(mesh)) return;
    const { position, color } = mesh.geometry.attributes;
    const index = mesh.geometry.index;
    const materials = [mesh.material].flat();
    const count = index ? index.count : position.count;
    const parts = mesh.geometry.groups.length && materials.length > 1
      ? mesh.geometry.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const part of parts) {
      const material = materials[part.materialIndex ?? 0] ?? materials[0];
      const painted = material.vertexColors && color;
      const plain = plainColour(material);
      const faces = facesOf(material, mesh.matrixWorld, api);
      const called = calledOf(mesh, material);
      const end = Math.min(count, part.start + part.count);
      for (let at = part.start; at + 2 < end; at += 3) {
        const corners = [];
        const tint = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          const vertex = index ? index.getX(at + k) : at + k;
          corner.fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld);
          corners.push(corner.x, corner.y, corner.z);
          if (!painted) continue;
          tint[0] += color.getX(vertex) / 3;
          tint[1] += color.getY(vertex) / 3;
          tint[2] += color.getZ(vertex) / 3;
        }
        const colour = painted ? plainColour(material, tint) : plain;
        triangles.push({ corners, colour: shaded(corners, colour), faces, called });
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

/** The triangle `corners` cut to where `ahead` of a point isn't negative, as triangles (none, itself, or two). */
function clipped(corners, ahead) {
  const points = [0, 3, 6].map((at) => corners.slice(at, at + 3));
  const far = points.map(ahead);
  if (far.every((each) => each >= 0)) return [corners];
  if (far.every((each) => each < 0)) return [];
  const kept = [];
  for (let k = 0; k < 3; k++) {
    const next = (k + 1) % 3;
    if (far[k] >= 0) kept.push(points[k]);
    if (far[k] >= 0 === far[next] >= 0) continue;
    const share = far[k] / (far[k] - far[next]);
    kept.push(points[k].map((part, c) => part + (points[next][c] - part) * share));
  }
  return kept.slice(2).map((point, k) => [...kept[0], ...kept[k + 1], ...point]);
}

/** Project from `eye` toward `at` as [x, y, inverse depth]. Clip triangles at the eye. */
function perspective(eye, at, fov) {
  const unit = (v) => v.map((part) => part / Math.hypot(...v));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ahead = unit(at.map((part, k) => part - eye[k]));
  const right = unit(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const scale = SIZE.height / 2 / Math.tan((fov * Math.PI) / 360);
  const along = (v, x, y, z) => v[0] * (x - eye[0]) + v[1] * (y - eye[1]) + v[2] * (z - eye[2]);
  const put = (x, y, z) => {
    const near = 1 / along(ahead, x, y, z);
    return [SIZE.width / 2 + along(right, x, y, z) * scale * near,
      SIZE.height / 2 - along(up, x, y, z) * scale * near, near];
  };
  put.clip = (corners) => clipped(corners, (point) => along(ahead, ...point) - NEAREST);
  return put;
}

/** Points put on a plan `half` metres each way (the room's frame, its back wall at the top): higher is nearer. */
function plan(half) {
  const scale = SIZE.height / 2 / half;
  return (x, y, z) => [SIZE.width / 2 + x * scale, SIZE.height / 2 + z * scale, y + 100];
}

/** `triangles` drawn as `put` places them, each nearer one over the last; with `behind` a face seen from its back is
 *  drawn so (`FROM_BEHIND`), its pixels counted there by what it's part of. */
function drawn(triangles, put, behind) {
  const { width, height } = SIZE;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const nearest = new Float32Array(width * height);
  const backs = new Array(behind ? width * height : 0);
  for (let at = 3; at < image.data.length; at += 4) image.data[at] = 255;
  const cut = put.clip
    ? triangles.flatMap((each) => put.clip(each.corners).map((corners) => ({ ...each, corners })))
    : triangles;
  for (const { corners: c, colour, faces, called } of cut) {
    const [a, b, d] = [0, 3, 6].map((at) => put(c[at], c[at + 1], c[at + 2]));
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    // (on the screen, y down, a front turns the way that makes its area negative)
    const back = behind && faces * area > 0;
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
        // (a leaf's two sides stand in one place: the one that faces the eye is the one seen)
        const slack = near * SAME_PLACE;
        if (behind && Math.abs(near - nearest[at]) <= slack ? back || !backs[at] : near <= nearest[at]) continue;
        nearest[at] = near;
        image.data.set(back ? FROM_BEHIND : colour, at * 4);
        if (behind) backs[at] = back ? called : undefined;
      }
    }
  }
  for (const called of backs) if (called) behind.set(called, (behind.get(called) ?? 0) + 1);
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

/** A flat square 4 cm wide looking up, its middle at (x, y, z). */
function square(x, y, z, look) {
  const [a, b, c, d] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + u * 0.02, y, z + v * 0.02]);
  return [{ corners: [...a, ...b, ...c], look }, { corners: [...a, ...c, ...d], look }];
}

const metres = (point) => point.map((part) => part.toFixed(2)).join(', ');

/** What floats and what flickers in `triangles` within `box` (its low corner, then its high), a line each. */
function faultsIn(triangles, box, canary) {
  const within = ({ corners }) => [0, 1, 2].every((axis) =>
    Math.min(corners[axis], corners[axis + 3], corners[axis + 6]) <= box[axis + 3]
    && Math.max(corners[axis], corners[axis + 3], corners[axis + 6]) >= box[axis]);
  const read = triangles.filter(within).map(({ corners, called, colour }) => ({
    corners, look: colour.map((part) => Math.round(part)).join(' '), called }));
  if (canary) {
    const [x, y, z] = [0, 1, 2].map((axis) => (box[axis] + box[axis + 3]) / 2);
    read.push(...square(x, y, z, PLANTED), ...square(x + 0.01, y, z + 0.01, `${PLANTED} too`));
  }
  // (a thing the box cuts through isn't whole, so whatever reaches past it is held up as far as this can say)
  const inside = ({ low, high }) => low.every((part, axis) => part > box[axis] && high[axis] < box[axis + 3]);
  const loose = floating(read).filter(inside);
  const flickers = flickering(read).filter(({ area, at }) => area >= FLICKER_LEAST
    && at.every((part, axis) => part > box[axis] + BOX_EDGE && part < box[axis + 3] - BOX_EDGE));
  const isPlanted = ({ looks }) => looks.some((look) => look.startsWith(PLANTED));
  if (canary) {
    return [
      ...(loose.some(isPlanted) ? [] : ['canary: a square hung in the air went unseen']),
      ...(flickers.some(isPlanted) ? [] : ['canary: two squares in one plane went unseen']),
    ];
  }
  return [
    ...loose.map(({ looks, low, high, gap }) =>
      `a thing painted ${looks[0]} floats ${(gap * 1000).toFixed(1)} mm`
        + ` from anything, (${metres(low)}) to (${metres(high)})`),
    ...flickers.map(({ looks, area, at }) =>
      `${looks.join(' and ')} lie in one plane at (${metres(at)}) and flicker, ${(area * 1e4).toFixed(1)} cm²`),
  ];
}

/**
 * Room `id` built and sketched: a plan with everything over each of `cuts` taken off (m), and the view of each of
 * `eyes` (`{ eye, at, fov }`). What floats or flickers in each of `boxes` is a problem (`canary`: planted in each).
 * @returns {Promise<{ lines: string[], sketches: { name: string, canvas: object }[], problems: string[] }>}
 */
export async function roomSketch(id, { cuts, eyes, boxes = [], canary = false, doors = false, hung = false }) {
  const host = await gameHost({ width: 1280, height: 720 });
  try {
    document.cookie = 'last-stand-quality=high';
    await host.load('/src/ui/overlay/glyphs.ts');
    await startEngine(host.load);
    const api = await host.load('/src/engine/api/index.ts');
    const { BUILT_APART } = await host.load('/src/world/roomWorker.ts');
    const houses = await host.load('/src/world/houses.ts');
    const { HOUSES } = await host.load('/src/data/houses.ts');
    if (hung && !eyes.length && !boxes.length && !doors) {
      return { ...await hungClear(host, api, trianglesOf, id, canary), sketches: [] };
    }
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
    const problems = boxes.flatMap((box) => faultsIn(triangles, box, canary));
    if (doors) {
      const { TAVERN_LOFT } = await host.load('/src/data/houses/tavern.ts');
      problems.push(...doorSweeps({ loft: TAVERN_LOFT }, TAVERN_LOFT.top, triangles));
    }
    const checked = hung ? await hungClear(host, api, trianglesOf, id, canary) : { lines: [], problems: [] };
    problems.push(...checked.problems);
    for (const { eye, at, fov } of eyes) {
      const name = `from ${eye.join(' ')} to ${at.join(' ')}`;
      const behind = new Map();
      sketches.push({ name, canvas: drawn(triangles, perspective(eye, at, fov), behind) });
      for (const [called, pixels] of behind) {
        if (pixels > BEHIND_MOST)
          problems.push(`${name}: ${called} is seen from behind, ${pixels} pixels: a hole in the game`);
      }
    }
    const lights = [];
    room.group.traverse((node) => { if (node.isPointLight) lights.push(node); });
    const lines = [...checked.lines, `${id}: ${triangles.length} triangles, ${lights.length}`
      + ` point lights, ${room.obstacles.length} circles kept off`];
    return { lines, sketches, problems };
  } finally {
    await host.close?.();
  }
}
