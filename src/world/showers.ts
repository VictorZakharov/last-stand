// One quad per falling drop. The same quad kicks up spray or spreads a ring at the landing point.
import {
  Attribute, ClampToEdgeWrapping, DataTexture, DoubleSide, InstancedGeometry, Mesh, NearestFilter, RGBAFormat, UnlitMaterial,
} from '../engine/api/index.ts';
import { movedByNumbers, rustLook, rustShader } from '../engine/custom';
import { rainSound } from '../core/sounds/rain';
import { COTTAGES, HALL, PORTICO, TERRACE } from '../data/village';
import type { Relief } from './ground';
import { FOUNTAIN } from './squareSizes';
import { COTTAGE } from './villagePlan';

// The relief and roofs at quarter-metre intervals, one byte per cell (144 KiB).
// 255 shelters the whole column even when the camera has cut the roof away.
const SIDE = 384, SCALE = 4, HALF = SIDE / (2 * SCALE), COVER = 255;
const pixel = (x: number) => Math.floor((x + HALF) * SCALE);
// Bulwark accepts RGBA maps. Each texel holds four neighbouring heights, one in each channel.
const channel = (i: number, j: number) => ((j >> 1) * (SIDE / 2) + (i >> 1)) * 4 + (j & 1) * 2 + (i & 1);

function landings(floor: Relief) {
  const bytes = new Uint8Array(SIDE * SIDE);
  const basin = (FOUNTAIN.r - FOUNTAIN.rim) * Math.cos(Math.PI / 8);
  for (let j = 0; j < SIDE; j++) {
    const z = (j + 0.5) / SCALE - HALF;
    const row = Math.round((z + floor.half) / floor.cell);
    for (let i = 0; i < SIDE; i++) {
      const x = (i + 0.5) / SCALE - HALF;
      const col = Math.round((x + floor.half) / floor.cell);
      const high = row >= 0 && row < floor.n && col >= 0 && col < floor.n ? floor.heights[row * floor.n + col] : 0;
      const hall = Math.abs(x - TERRACE.x) < HALL.half + 0.7 && z > HALL.wall - 1 && z < PORTICO.z + 1.15;
      const water = x * x + z * z < basin * basin;
      bytes[channel(i, j)] = hall || high < 0 ? COVER : Math.round(100 * (water ? FOUNTAIN.water : high));
    }
  }
  for (const house of COTTAGES) {
    const { x, z, size, facing } = house, c = Math.cos(facing), s = Math.sin(facing);
    const w = (COTTAGE.w / 2 + COTTAGE.eave) * size + 0.17;
    const d = (COTTAGE.d / 2 + COTTAGE.eave) * size + 0.17;
    const r = Math.hypot(w, d);
    for (let j = Math.max(0, pixel(z - r)); j <= Math.min(SIDE - 1, pixel(z + r)); j++) {
      for (let i = Math.max(0, pixel(x - r)); i <= Math.min(SIDE - 1, pixel(x + r)); i++) {
        const dx = (i + 0.5) / SCALE - HALF - x, dz = (j + 0.5) / SCALE - HALF - z;
        if (Math.abs(dx * c - dz * s) < w && Math.abs(dx * s + dz * c) < d) bytes[channel(i, j)] = COVER;
      }
    }
  }
  const map = new DataTexture(bytes, SIDE / 2, SIDE / 2, RGBAFormat);
  map.wrapS = map.wrapT = ClampToEdgeWrapping;
  map.magFilter = map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return {
    map,
    covered: (x: number, z: number) => Math.abs(x) < HALF && Math.abs(z) < HALF && bytes[channel(pixel(x), pixel(z))] === COVER,
  };
}

// Recycle only the far edge of the grid as the eye moves. Everything else, including the wind,
// is keyed to the world cell. Each pass through a cell picks a new landing site and drop size.
const GRID = 44, LAYERS = 8;
const rain = rustShader({
  name: 'village-shower',
  hooks: /* wgsl */ `
fn rain_seed(p: vec3f) -> vec3f {
  var a = fract(p * vec3f(0.1031, 0.11369, 0.13787));
  a += dot(a, a.yzx + 19.19);
  return fract((a.xxy + a.yxx) * a.zyx);
}

fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let side = ${GRID}u;
  let layer = f32(instance / (side * side));
  let cell = floor(g.cam_pos.xz) + vec2f(f32(instance % side), f32((instance / side) % side)) - ${GRID / 2}.0;
  let seed = rain_seed(vec3f(cell, layer + 1.0));
  let power = m.c[0].x;
  let cycle = g.cam_pos.w * (0.69 + seed.y * 0.33) + seed.x;
  let drop = rain_seed(vec3f(cell + 23.1 * layer, floor(cycle) + 7.2));
  let at = cell + drop.xy;
  let away = distance(at, g.cam_pos.xz);
  let density = power * ${LAYERS}.0 - layer;
  var alpha = smoothstep(-0.1, 0.18, density - seed.z) * (1.0 - smoothstep(12.0, 21.0, away));
  let loc = clamp(floor(at * ${SCALE}.0) + ${SIDE / 2}.0, vec2f(0.0), vec2f(${SIDE - 1}.0));
  let texel = (floor(loc * 0.5) + 0.5) / ${SIDE / 2}.0;
  let heights = textureSampleLevel(t_extra0, samp, texel, 0.0);
  let height = heights[(u32(loc.y) & 1u) * 2u + (u32(loc.x) & 1u)];
  if (height > 0.99 || alpha <= 0.0) {
    (*v).position = vec3f(at.x, -1.0, at.y);
    (*v).c0 = vec4f(0.0);
    return;
  }
  let ground = vec3f(at.x, height * 2.55 + 0.023, at.y);
  let uv = (*v).uv;
  let phase = fract(cycle);
  let size = 0.45 + 0.55 * drop.z;
  let light = 0.38 + 0.62 * m.c[0].y;
  alpha *= size * light;
  if (phase < 0.84) {
    let h = (0.84 - phase) * 12.5;
    let gust = sin(g.cam_pos.w * 0.94 - at.x * 0.17 + at.y * 0.11);
    let line = vec3f(-0.055 - power * (0.105 + gust * 0.058), 1.0, 0.035 + 0.026 * gust);
    let head = ground + line * h;
    let eye = g.cam_pos.xyz - head;
    let across = normalize(cross(line, eye) + vec3f(0.00001));
    let width = (0.004 + min(length(eye), 17.0) * 0.00084) * size;
    let tail = (0.18 + 0.23 * seed.y) * size * (0.66 + 0.48 * power);
    (*v).position = head + line * (uv.y * tail) + across * (uv.x * width);
    alpha *= smoothstep(1.0, 3.4, length(eye)) * smoothstep(0.0, 0.055, phase);
    (*v).c0 = vec4f(uv, alpha * (0.23 + 0.22 * power), 0.0);
  } else {
    let age = (phase - 0.84) / 0.16;
    let ring = drop.z > 0.87 - 0.17 * power || height > 0.2;
    let coord = vec2f(uv.x, uv.y * 2.0 - 1.0);
    let radius = (0.025 + age * 0.115) * size;
    let sideward = normalize(vec2f(g.cam_pos.z - at.y, at.x - g.cam_pos.x) + vec2f(0.00001));
    let offset = sideward * coord.x * radius;
    let spray = vec3f(offset.x, uv.y * 0.115 * size * (4.0 * age * (1.0 - age)), offset.y);
    (*v).position = ground + select(spray, vec3f(coord.x, 0.0, coord.y) * radius, ring);
    (*v).c0 = vec4f(coord, alpha * (1.0 - age) * select(0.56, 0.32, ring), select(1.0, 2.0, ring));
  }
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let uv = in.c0.xy;
  var shape = (1.0 - abs(uv.x)) * (1.0 - uv.y * 0.96);
  if (in.c0.w > 1.5) {
    shape = (1.0 - smoothstep(0.025, 0.19, abs(length(uv) - 0.76))) * (0.38 + 0.95 * abs(uv.y));
  } else if (in.c0.w > 0.5) {
    let bead = vec2f(abs(uv.x) - 0.55, uv.y - 0.42 + 0.22 * uv.x);
    shape = 1.0 - smoothstep(0.08, 0.43, length(bead));
  }
  (*s).base.a *= shape * in.c0.z;
  return (*s).base.a > 0.002;
}
`,
});

export function passingRain(floor: Relief) {
  const surface = landings(floor), sound = rainSound();
  const geometry = new InstancedGeometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = GRID * GRID;
  let intensity = 0, day = 0;
  const material = rustLook(new UnlitMaterial({
    color: 0xc6ddeb, transparent: true, depthWrite: false, side: DoubleSide,
  }), movedByNumbers({
    shader: rain, maps: [surface.map], numbersUsed: 2,
    numbers(out) { out[0] = intensity; out[1] = day; },
  }));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData.aheadHidden = true;
  mesh.visible = false;
  mesh.name = 'passing shower';
  return {
    mesh,
    set(strength: number, daylight: number) {
      intensity = strength;
      day = daylight;
      mesh.visible = intensity > 0.012;
      geometry.instanceCount = GRID * GRID * Math.max(1, Math.ceil(intensity * LAYERS));
    },
    listen(at?: { x: number; z: number }) {
      sound(at ? intensity : 0, !!at && intensity > 0 && surface.covered(at.x, at.z));
    },
  };
}
