// Two draws for the entire shower. Drops, splash crowns, surface rings and
// torn leaves share a streaming triangle buffer. The water below is lit.
import {
  Attribute, DoubleSide, DynamicDrawUsage, Geometry, Mesh, type Node, UnlitMaterial,
} from '../engine/api/index.ts';
import { weather } from '../game/weatherState';
import { mulberry, TAU } from '../util';
import { stormPools } from './stormPools';
import type { stormRoofs } from './stormRoofs';

const DROPS = 2200, CROWNS = 104, LEAVES = 22, RINGS = 56, EDGES = 11;
const SPOUTS = 44, BEADS = 4;
const LIGHT = { drops: 860, leaves: 8, spouts: 24 };
const vertices = (drops: number, leaves: number, spouts: number) =>
  drops * 3 + CROWNS * 9 + leaves * 6 + RINGS * EDGES * 6 + spouts * (1 + BEADS) * 3;
const capacity = vertices(DROPS, LEAVES, SPOUTS);
const lightCapacity = vertices(LIGHT.drops, LIGHT.leaves, LIGHT.spouts);
const circle = Array.from({ length: EDGES + 1 }, (_, i) =>
  ({ x: Math.sin(TAU * i / EDGES), z: Math.cos(TAU * i / EDGES) }));
type Floor = (x: number, z: number) => number;

export function stormLayer(parent: Node, roofs: ReturnType<typeof stormRoofs>) {
  const rng = mulberry(37899);
  const pools = stormPools(roofs);
  const geometry = new Geometry();
  const pos = new Attribute(new Float32Array(3 * capacity), 3).setUsage(DynamicDrawUsage);
  const rgba = new Attribute(new Float32Array(4 * capacity), 4).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', rgba);
  const mat = new UnlitMaterial({ vertexColors: true, transparent: true, side: DoubleSide, depthWrite: false });
  const mesh = new Mesh(geometry, mat);
  mesh.name = 'Driving rain and spray';
  // These share one draw. A gust after the rain can still carry leaves.
  const parts = { falling: 0, streams: 0, splashes: 0, leaves: 0 };
  mesh.userData.weather = parts;
  mesh.frustumCulled = false;
  mesh.visible = pools.mesh.visible = false;
  parent.add(pools.mesh, mesh);

  const drops = Array.from({ length: DROPS }, () => ({
    x: 0, z: 0, y: 0, speed: 11 + rng() * 7, strength: 0.48 + rng() * 0.52,
  }));
  const crowns = Array.from({ length: CROWNS }, () => ({
    x: 0, y: 0, z: 0, hitAt: -Infinity, size: 0.044 + rng() * 0.067, phase: rng() * TAU,
  }));
  const leaves = Array.from({ length: LEAVES }, () => ({
    x: 0, y: 0, z: 0, phase: rng() * TAU, size: 0.044 + rng() * 0.06, pace: 0.8 + rng() * 0.6,
  }));
  let count = 0, active = 0, activeLeaves = 0, crown = 0, rings = 0;
  let lastX = Infinity, lastZ = Infinity;
  function rain(x: number, y: number, z: number, alpha: number) {
    pos.setXYZ(count, x, y, z);
    rgba.setXYZW(count++, 0.66, 0.79, 0.91, alpha);
  }
  // Narrow broken highlights on the passing rim of a wave. The water and
  // the rings share the same world-space centres even as the hero passes.
  function ripple(x: number, y: number, z: number, r: number, life: number) {
    if (rings >= RINGS || life < 0.03 || r < 0.014) return;
    rings++;
    const l = r - 0.011;
    for (let i = 0; i < EDGES; i++) {
      const a = circle[i], b = circle[i + 1];
      const alpha = life * (0.19 + 0.16 * a.z);
      rain(x + a.x * l, y, z + a.z * l, alpha);
      rain(x + a.x * r, y, z + a.z * r, alpha);
      rain(x + b.x * l, y, z + b.z * l, alpha);
      rain(x + b.x * l, y, z + b.z * l, alpha);
      rain(x + b.x * r, y, z + b.z * r, alpha);
      rain(x + a.x * r, y, z + a.z * r, alpha);
    }
  }
  function hide() {
    mesh.visible = pools.mesh.visible = false;
    active = 0;
    lastX = Infinity;
  }

  function step(dt: number, time: number, x: number, z: number, floor: Floor, low: boolean, cam: Node) {
    count = rings = 0;
    const reset = Math.abs(x - lastX) + Math.abs(z - lastZ) > 10;
    lastX = x; lastZ = z;
    if (reset) {
      active = activeLeaves = 0;
      for (const c of crowns) c.hitAt = -Infinity;
      pools.mesh.visible = false;
    }
    pools.step(time, x, z, floor, low, ripple);
    const wet = weather.rain, wind = weather.gust;
    const n = Math.round((low ? LIGHT.drops : DROPS) * Math.sqrt(Math.min(1, wet)));
    const radius = low ? 9.7 : 12.4;
    const vx = wind * 8.6, vz = wind * 3.8 + 0.65;
    const right = cam.matrixWorld.elements;
    const shine = (0.21 + 0.18 * wet + weather.flash * 0.35) * (low ? 1.24 : 1);
    // Water gathers in the low spots on the lip. A short unbroken stream
    // narrows into beads, further apart the longer they have been falling.
    let spouts = 0;
    if (wet > 0) for (const roof of roofs.near) {
      for (const lip of roof.lips) {
        const distance = Math.hypot(lip.x - x, lip.z - z);
        if (distance >= radius || spouts >= (low ? LIGHT.spouts : SPOUTS)) continue;
        const sx = lip.x + lip.sin * 0.045, sz = lip.z + lip.cos * 0.045;
        if (roofs.at(sx, sz) >= lip.y - 0.12) continue; // wing of the same house
        const phase = time * lip.rate + lip.phase * 40;
        const pulse = 0.62 + 0.38 * Math.sin(phase * 3.6);
        const force = Math.min(1, radius - distance) * wet * pulse;
        const dx = lip.sin * 0.25 + wind * 0.15, dz = lip.cos * 0.25 + wind * 0.07;
        const tx = sx + dx, tz = sz + dz;
        const base = Math.max(floor(tx, tz), roofs.at(tx, tz));
        const drop = lip.y - base;
        if (drop < 0.3) continue;
        spouts++;
        const wide = (0.022 + distance * 0.001) * (0.44 + force);
        const wx = right[0] * wide, wz = right[2] * wide;
        const a = shine * force * 1.95;
        const length = Math.min(drop * 0.28, 0.11 + 0.51 * force);
        rain(lip.x - wx, lip.y, lip.z - wz, a);
        rain(lip.x + wx, lip.y, lip.z + wz, a);
        rain(sx + dx * 0.18, lip.y - length, sz + dz * 0.18, a * 0.33);
        const flow = time * Math.sqrt(4.905 / drop) + lip.phase;
        for (let n = 0; n < BEADS; n++) {
          const t = (flow + n / BEADS) % 1;
          const u = sx + dx * (0.18 + 0.82 * t), v = sz + dz * (0.18 + 0.82 * t);
          const h = lip.y - length - (drop - length) * t * t;
          const w = 0.48 + 0.12 * Math.sin(phase + n);
          rain(u - wx * w, h, v - wz * w, a);
          rain(u + wx * w, h, v + wz * w, a);
          rain(u, h + (0.07 + 0.21 * t) * (1 + force), v, a * 0.15);
        }
        if (base === floor(tx, tz)) {
          const t = (flow * 2) % 1;
          ripple(tx, base + 0.026, tz, 0.05 + t * 0.16, force * (1 - t));
        }
      }
    }
    parts.streams = spouts * (BEADS + 1);
    const beforeDrops = count;
    // The cloud travels with the player, the individual drops do not. Seed
    // the entire column on entry, then replace fallen drops only at its top.
    for (let i = 0; i < n; i++) {
      const d = drops[i];
      const fresh = i >= active;
      d.x += vx * dt; d.z += vz * dt; d.y -= dt * d.speed;
      const gone = Math.abs(d.x - x) > radius + 4 || Math.abs(d.z - z) > radius + 4;
      const ground = fresh || gone ? 0 : Math.max(floor(d.x, d.z), roofs.at(d.x, d.z));
      if (fresh || gone || d.y <= ground) {
        if (!fresh && !gone && d.y + dt * d.speed >= ground && i % 3 === 0 &&
            Math.abs(d.x - x) < 8 && Math.abs(d.z - z) < 8) {
          const hit = crowns[crown++ % CROWNS];
          hit.x = d.x; hit.z = d.z; hit.y = ground + 0.023; hit.hitAt = time;
        }
        const height = (fresh || gone ? rng() : 1) * 9.6;
        const px = x + (2 * rng() - 1) * radius, pz = z + (2 * rng() - 1) * radius;
        d.x = px - vx * height / d.speed;
        d.z = pz - vz * height / d.speed;
        d.y = Math.max(floor(px, pz), roofs.at(d.x, d.z)) + height;
      }
      const dx = d.x - cam.position.x, dy = d.y - cam.position.y, dz = d.z - cam.position.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (distance < 1.15) continue;
      const strength = shine * d.strength * Math.min(1, distance - 1.15);
      const width = Math.min(0.024, 0.004 + 0.001 * distance) * (low ? 1.25 : 1);
      const ax = width * right[0], ay = width * right[1], az = width * right[2];
      const shutter = 0.012 + 0.016 * d.strength;
      rain(d.x - ax, d.y - ay, d.z - az, strength);
      rain(d.x + ax, d.y + ay, d.z + az, strength);
      rain(d.x - vx * shutter, d.y + d.speed * shutter, d.z - vz * shutter, 0);
    }
    active = n;
    parts.falling = (count - beforeDrops) / 3;
    // A wet frame can be followed by a long gap without drawing, e.g.
    // while loading a room. Never resume a splash from a past storm.
    for (const c of crowns) {
      const t = (time - c.hitAt) / 0.16;
      if (t >= 1 || t < 0) continue;
      const a = 0.53 * (1 - t);
      for (let i = 0; i < 3; i++) {
        const phi = c.phase + i * 2.094;
        const u = Math.cos(phi), v = Math.sin(phi);
        const px = c.x + u * c.size * t, pz = c.z + v * c.size * t;
        rain(px + v * 0.013, c.y, pz - u * 0.013, a);
        rain(px - v * 0.013, c.y, pz + u * 0.013, a);
        rain(px + u * 0.042, c.y + c.size * (0.35 + t * (1 - t) * 3.2), pz + v * 0.042, a * 0.45);
      }
    }
    parts.splashes = count / 3 - parts.falling - parts.streams;
    const beforeLeaves = count;
    // The occasional ochre leaf rolls on its long axis in the same wind
    // as the rain. Keep the last few centimetres clear of the terrain.
    const limit = low ? LIGHT.leaves : LEAVES;
    if (Math.abs(wind) > 0.1) {
      const strength = Math.min(1, (Math.abs(wind) - 0.1) * 2.5);
      for (let i = 0; i < limit; i++) {
        const leaf = leaves[i], phase = time * leaf.pace + leaf.phase;
        leaf.x += dt * (vx * 0.61 + Math.cos(phase * 4.8) * 0.72);
        leaf.z += dt * (vz * 0.54 + Math.sin(phase * 3) * 0.8);
        // The first gust can follow a calm arrival or a rise in quality.
        const fresh = i >= activeLeaves;
        if (fresh || Math.abs(leaf.x - x) > 10 || Math.abs(leaf.z - z) > 10) {
          leaf.x = x + (fresh ? rng() * 18 - 9 : -9.8 * Math.sign(wind));
          leaf.z = z + rng() * 19 - 9.5;
        }
        const a = leaf.size * Math.cos(phase * 8), b = leaf.size * Math.sin(phase * 8);
        const h = floor(leaf.x, leaf.z) + 0.16 + (0.44 + 0.43 * Math.sin(phase * 2.1)) * strength;
        if (h < roofs.at(leaf.x, leaf.z)) continue;
        const y = Math.sin(phase * 13) * 0.039, u = leaf.x, v = leaf.z;
        pos.setXYZ(count, u - a, h - y, v - b);
        pos.setXYZ(count + 1, u - b * 0.44, h + 0.01, v + a * 0.44);
        pos.setXYZ(count + 2, u + a, h + y, v + b);
        pos.setXYZ(count + 3, u - a, h - y, v - b);
        pos.setXYZ(count + 4, u + b * 0.44, h - 0.02, v - a * 0.44);
        pos.setXYZ(count + 5, u + a, h + y, v + b);
        for (let j = 0; j < 6; j++) rgba.setXYZW(count++, j < 3 ? 0.22 : 0.14, 0.102, 0.03, strength);
      }
      activeLeaves = limit;
    } else activeLeaves = 0;
    parts.leaves = (count - beforeLeaves) / 3;
    mesh.visible = count > 0;
    if (!count) return;
    // The engine uploads attribute.count vertices even if drawRange is
    // shorter. After the last splash, upload just the leaf budget. Keep
    // both sizes fixed per quality to avoid resizing for individual drops.
    pos.count = rgba.count = !wet && !beforeLeaves ? limit * 6 : low ? lightCapacity : capacity;
    geometry.setDrawRange(0, count);
    pos.needsUpdate = rgba.needsUpdate = true;
  }
  return { step, hide };
}
