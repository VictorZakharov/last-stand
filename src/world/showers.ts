// One quad per falling drop. Reuse it for the impact and the wave it leaves behind.
import { Attribute, DoubleSide, InstancedGeometry, Mesh, UnlitMaterial } from '../engine/api/index.ts';
import { movedByNumbers, rustLook, rustShader } from '../engine/custom';
import { rainContact, type RainField } from '../engine/looks/rain';
import { rainSound } from '../core/sounds/rain';
import type { Player } from '../entities/player';
import { RainWalk } from './rainWalk';
import type { RainSurfaces } from './rainSurfaces';
import { BARREL } from './yardCore';

// Recycle only the far edge of the grid as the eye moves. Everything else, including the wind,
// is keyed to the world cell. Each pass through a cell picks a new landing site and drop size.
const GRID = 44, LAYERS = 11, BEADS = 32;
const rain = rustShader({
  name: 'village-shower',
  hooks: rainContact('t_extra0') + /* wgsl */ `
fn rain_seed(p: vec3f) -> vec3f {
  var a = fract(p * vec3f(0.1031, 0.11369, 0.13787));
  a += dot(a, a.yzx + 19.19);
  return fract((a.xxy + a.yxx) * a.zyx);
}

// Launch two small fans of beads from the very same crests that bend the reflection.
// Keep each bead on its trajectory through the apex. Its short streak follows its velocity.
fn boot_spray(v: ptr<function, Vertex>, index: u32) {
  let step = select(m.c[1], m.c[2], index >= ${BEADS}u);
  let uv = vec2f((*v).uv.x, (*v).uv.y * 2.0 - 1.0);
  let seed = rain_seed(vec3f(step.xy * 17.0, f32(index) + 0.33));
  let t = step.z - 0.034 * seed.z;
  let lift = (0.72 + 1.36 * seed.x) * sqrt(step.w);
  let h = (lift - 4.9 * t) * t;
  if (t < 0.0 || h <= 0.0 || seed.y > 0.24 + step.w * 0.76) {
    (*v).position = vec3f(step.x, -1.0, step.y);
    (*v).c0 = vec4f(0.0);
    return;
  }
  let angle = (f32(index) + seed.x) * (6.2831853 / ${BEADS}.0);
  let outward = vec2f(sin(angle), cos(angle));
  let speed = (0.63 + seed.z * 1.42) * step.w;
  let at = step.xy + outward * (0.083 + speed * t);
  let pos = vec3f(at.x, rain_height(rain_cell(step.xy)) + 0.018 + h, at.y);
  let velocity = vec3f(outward.x * speed, lift - 9.8 * t, outward.y * speed);
  let eye = g.cam_pos.xyz - pos;
  let across = normalize(cross(velocity, eye) + vec3f(0.00001));
  let along = normalize(cross(eye, across) + vec3f(0.00001));
  let size = (0.004 + 0.007 * seed.y + 0.0012 * min(length(eye), 8.0)) * sqrt(step.w);
  (*v).position = pos + across * (size * uv.x) + (along * size + velocity * 0.006) * uv.y;
  let alpha = (0.37 + 0.52 * seed.z) * smoothstep(0.0, 0.026, h);
  (*v).c0 = vec4f(uv, alpha, 3.0);
}

fn vertex_hook(v: ptr<function, Vertex>, id: u32) {
  if (id < ${2 * BEADS}u) { boot_spray(v, id); return; }
  let instance = id - ${2 * BEADS}u;
  let side = ${GRID}u;
  let layer = f32(instance / (side * side));
  let cell = floor(g.cam_pos.xz) + vec2f(f32(instance % side), f32((instance / side) % side)) - ${GRID / 2}.0;
  let seed = rain_seed(vec3f(cell, layer + 1.0));
  let power = m.c[0].x;
  let cycle = g.cam_pos.w * (0.49 + seed.y * 0.39) + seed.x;
  let drop = rain_seed(vec3f(cell + 23.1 * layer, floor(cycle) + 7.2));
  let at = cell + drop.xy;
  let away = distance(at, g.cam_pos.xz);
  let density = power * ${LAYERS}.0 - layer;
  var alpha = smoothstep(-0.1, 0.18, density - seed.z) * (1.0 - smoothstep(11.0, 21.0, away));
  if (alpha <= 0.0) {
    (*v).position = vec3f(at.x, -1.0, at.y);
    (*v).c0 = vec4f(0.0);
    return;
  }
  let land = rain_at(at);
  let height = select(land.x, m.c[0].w, land.z > 0.25 && land.z < 0.75);
  let ground = vec3f(at.x, height + 0.008, at.y);
  let uv = (*v).uv;
  let phase = fract(cycle);
  let size = 0.38 + 0.62 * drop.z;
  let light = 0.44 + 0.56 * m.c[0].y;
  alpha *= size * light;
  if (phase < 0.84) {
    let h = (0.84 - phase) * 11.2;
    let gust = sin(g.cam_pos.w * 0.94 - at.x * 0.17 + at.y * 0.11);
    let line = vec3f(-0.03 - power * (0.086 + gust * 0.056) + 0.06 * (seed.z - 0.5),
      1.0, 0.028 * gust + 0.062 * (drop.y - 0.5));
    let head = ground + line * h;
    let eye = g.cam_pos.xyz - head;
    let dist = length(eye);
    let across = normalize(cross(line, eye) + vec3f(0.00001));
    // A short exposure on a moving bead. Big, fast drops have longer, fainter trails.
    let width = (0.0035 + min(dist, 16.0) * 0.0021) * size;
    let tail = (0.047 + 0.12 * seed.y * seed.y) * size * (0.7 + 0.43 * power);
    (*v).position = head + line * (uv.y * tail) + across * (uv.x * width);
    let glint = 0.55 + 0.45 * sin(at.x * 11.0 + at.y * 5.0 + h * 1.4);
    alpha *= smoothstep(0.43, 2.6, dist) * smoothstep(0.0, 0.055, phase);
    (*v).c0 = vec4f(uv, alpha * (0.17 + 0.25 * glint), 0.0);
  } else {
    let age = (phase - 0.84) / 0.16;
    let ring = land.z > 0.25 || pooled(land.y, m.c[0].z) > 0.5;
    let coord = vec2f(uv.x, uv.y * 2.0 - 1.0);
    let radius = (0.017 + age * 0.139) * size;
    let sideward = normalize(vec2f(g.cam_pos.z - at.y, at.x - g.cam_pos.x) + vec2f(0.00001));
    let offset = sideward * coord.x * radius;
    let spray = vec3f(offset.x, uv.y * (0.035 + 0.062 * seed.z) * size * (4.0 * age * (1.0 - age)), offset.y);
    (*v).position = ground + select(spray, vec3f(coord.x, 0.0, coord.y) * radius, ring);
    let fade = select(0.41 * (1.0 - age), 0.36, ring);
    (*v).c0 = vec4f(coord, alpha * (1.0 - age) * fade, select(1.0, 2.0, ring) + 0.45 * seed.x);
  }
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let uv = in.c0.xy;
  var shape: f32;
  if (in.c0.w > 2.5) {
    let bead = length(uv);
    let spark = 1.0 - smoothstep(0.0, 0.52, length(uv - vec2f(-0.18, 0.29)));
    shape = (0.39 + 0.61 * spark) * (1.0 - smoothstep(0.52, 1.0, bead));
  } else if (in.c0.w > 1.5) {
    // Only arcs tilted toward the sky catch it. The inside of the wave is darker.
    let r = length(uv);
    let slope = abs(dot(uv, vec2f(sin(in.c0.w * 8.0), cos(in.c0.w * 8.0))));
    shape = (1.0 - smoothstep(0.015, 0.19, abs(r - 0.74))) * (0.1 + slope);
    if (r < 0.72) { (*s).base = vec4f(vec3f(0.015), (*s).base.a); }
  } else if (in.c0.w > 0.5) {
    let bead = vec2f(abs(uv.x) - 0.49, uv.y - 0.32 + (in.c0.w - 1.21) * 3.5 * uv.x);
    shape = 1.0 - smoothstep(0.025, 0.44, length(bead));
  } else {
    let bead = length(vec2f(uv.x, (uv.y - 0.18) * 4.6));
    let glint = 1.0 - smoothstep(0.04, 0.87, bead);
    let trail = (1.0 - smoothstep(0.0, 0.73, abs(uv.x))) * (1.0 - uv.y);
    shape = glint * 0.66 + trail * 0.42 * smoothstep(0.0, 0.14, uv.y);
  }
  (*s).base.a *= shape * in.c0.z;
  return (*s).base.a > 0.002;
}
`,
});

export function passingRain(field: RainField, surface: RainSurfaces) {
  const sound = rainSound();
  const walk = new RainWalk(field, surface);
  const { barrel } = surface;
  const geometry = new InstancedGeometry();
  geometry.setAttribute('position', new Attribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.instanceCount = GRID * GRID;
  let intensity = 0, day = 0, manual = 0;
  const material = rustLook(new UnlitMaterial({
    color: 0xc3d1da, transparent: true, depthWrite: false, side: DoubleSide,
  }), movedByNumbers({
    shader: rain, maps: [field.map], numbersUsed: 12,
    numbers(out) {
      out[0] = intensity; out[1] = day; out[2] = field.pooled; out[3] = barrel.position.y;
      out.set(field.waves, 4);
    },
  }));
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData.aheadHidden = true;
  mesh.visible = false;
  mesh.name = 'passing shower';
  if (import.meta.env.DEV) mesh.userData.rainWalk = walk;
  return {
    mesh,
    advance(dt: number) {
      walk.advance(dt);
      manual = Math.min(1, manual + dt * intensity / 9);
    },
    set(strength: number, daylight: number, wet: number, fill: number | null, driving = false) {
      intensity = strength;
      day = daylight;
      if (fill !== null || !intensity) manual = 0;
      const level = fill ?? manual;
      barrel.position.y = BARREL.water + (BARREL.rim - 0.012 - BARREL.water) * level;
      barrel.scale.setScalar(0.273 - 0.019 * level);
      field.wet = Math.sqrt(wet);
      field.pooled = Math.min(1, wet * 0.57 + Math.min(wet, level) * 0.75);
      // The wind-driven layer already draws the squall. Keep the boot spray.
      const layers = !driving && intensity > 0.012 ? Math.ceil(intensity * LAYERS) : 0;
      mesh.visible = layers > 0 || field.waves[3] > 0 || field.waves[7] > 0;
      geometry.instanceCount = 2 * BEADS + GRID * GRID * layers;
    },
    rainAt(x: number, z: number) {
      return intensity && !surface.covered(x, z) ? intensity : 0;
    },
    listen(hero?: Player, indoors?: number) {
      walk.follow(hero, intensity > 0.012);
      sound(indoors ?? (hero ? intensity : 0), walk.cover, walk.inside);
    },
  };
}
