import { blowAt, glide, guard, voice } from '../core/audio';
import { weatherNow } from './villageWeather';
import { COTTAGES, HALL, TERRACE } from '../data/village';
import { Attribute, DoubleSide, Geometry, Mesh, UnlitMaterial } from '../engine/api/index.ts';
import { rustLook, rustShader } from '../engine/custom';
import { mulberry } from '../util';
import type { Updater } from './props';

// Seed the drops once in world space. Roofed sites have no drops underneath
// even when a cutaway lets us see through the walls. The horizon fades out.
const rain = rustShader({
  name: 'village-shower',
  hooks: /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  let uv = (*v).uv;
  let p = (*v).position;
  let elapsed = g.cam_pos.w;
  let phase = fract(p.y - elapsed * (0.77 + p.y * 0.44));
  let h = 11.5 * phase + 0.015 + uv.y * (0.16 + 0.18 * p.y);
  let drift = -0.092 + 0.041 * sin(elapsed * 0.83 + p.z * 0.13);
  let line = vec3f(drift, 1.0, 0.018);
  let eye = g.cam_pos.xyz - vec3f(p.x, h, p.z);
  let across = normalize(cross(line, eye) + vec3f(0.0001));
  let far = length(eye);
  let width = 0.006 + 0.00053 * min(far, 20.0);
  (*v).position = vec3f(p.x, 0.0, p.z) + line * h + across * width * uv.x;
  (*v).c0 = vec4f(uv, smoothstep(0.7, 2.7, far) * (1.0 - smoothstep(14.0, 33.0, far)), phase);
}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let tail = 1.0 - in.c0.y * 0.87;
  (*s).base.a *= in.c0.z * tail * smoothstep(0.0, 0.03, in.c0.w);
  return (*s).base.a > 0.002;
}
`,
});

const patter = guard((intensity: number) => {
  const v = voice(0, 0.045);
  for (const [hz, mix] of [[840, 0.092], [3860, 0.038]]) {
    const air = glide(v, 'bandpass', 0.82, [[0, hz], [0.84, hz * 1.14], [1.8, hz]]);
    v.loop(air);
    air.connect(blowAt(v, 0, mix * intensity, 1.22, v.out, 0.65));
  }
  v.start();
  v.stopAt(v.t + 2);
}, 'detail');

function covered(x: number, z: number): boolean {
  if (Math.abs(x - TERRACE.x) < HALL.half + 1 && z < TERRACE.front) return true;
  return COTTAGES.some(h => {
    const dx = x - h.x, dz = z - h.z, s = Math.sin(h.facing), c = Math.cos(h.facing);
    return Math.abs(dx * c - dz * s) < 3.95 * h.size && Math.abs(dx * s + dz * c) < 3.3 * h.size;
  });
}

export function passingRain() {
  const rng = mulberry(482), vertices: number[] = [], corners: number[] = [], indices: number[] = [];
  for (let i = 0; i < 12400; i++) {
    const x = rng() * 106 - 57, z = rng() * 92 - 46, phase = rng();
    if (covered(x, z)) continue;
    const base = vertices.length / 3;
    for (let j = 0; j < 4; j++) vertices.push(x, phase, z);
    corners.push(-1, 0, 1, 0, 1, 1, -1, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(Float32Array.from(vertices), 3));
  geometry.setAttribute('uv', new Attribute(Float32Array.from(corners), 2));
  geometry.setIndex(indices);
  const material = rustLook(new UnlitMaterial({
    color: 0xb6d0db, transparent: true, depthWrite: false, side: DoubleSide,
  }), { shader: rain, static: true, numbersUsed: 1, numbers() {} });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.name = 'passing shower';
  let intensity = 0, next = 0;
  const update: Updater = (dt, time) => {
    if (dt <= 0 || !mesh.visible || time < next) return;
    patter(intensity);
    next = time + 0.97;
  };
  return {
    mesh, update,
    set(hour: number, day: number) {
      intensity = weatherNow(hour).rain;
      mesh.visible = intensity > 0.012;
      material.opacity = intensity * (0.11 + 0.26 * day);
    },
  };
}
