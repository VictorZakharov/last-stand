// The shape in flight tells a hero which way to leave her marks. A whole salvo shares one
// blade or star and one material. Only the mounts move as the floor circles fill.
import { additive } from '../core/effectGlow';
import { SHEAR, STARS } from '../data/foes/lunaveil';
import { Attribute, Geometry, Mesh, Node, type Vec3 } from '../engine/api/index.ts';
import { addEffect, groundFlash, shockwave } from '../fx/effects';
import { burst, col, particles } from '../fx/particles';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';

export function lunaImpact(pos: Vec3, stars: boolean): void {
  const { radius, colour: color } = stars ? STARS : SHEAR;
  groundFlash(pos, { color, intensity: 1.5, radius, life: 0.34 });
  shockwave(pos, { color, intensity: 2, from: 0.12, to: radius, life: 0.42 });
  burst(pos, { color, count: 12, life: 0.48, speed: 2, up: stars ? 7 : 3, size: 0.14 });
}

function shape(stars: boolean): Geometry {
  const vertices: number[] = [], faces: number[] = [];
  if (stars) {
    // Two crossed four-point stars. Stretch the upper point into a comet's tail.
    for (const turn of [0, Math.PI / 2]) {
      const base = vertices.length / 3;
      vertices.push(0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, r = i === 2 ? 1.8 : i % 2 ? 0.12 : 0.53;
        const side = r * Math.cos(a);
        vertices.push(side * Math.cos(turn), r * Math.sin(a), side * Math.sin(turn));
        faces.push(base, base + i + 1, base + (i + 1) % 8 + 1);
      }
    }
  } else {
    // A curved cutting edge, with a second, thinner crescent following it.
    for (const trailing of [false, true]) {
      for (let i = 0; i <= 20; i++) {
        const u = i / 10 - 1, arch = 1 - u * u;
        const z = arch * 0.94 - (trailing ? 0.86 : 0.42), y = 0.32 * u;
        const width = arch * (trailing ? 0.09 : 0.27), k = vertices.length / 3;
        vertices.push(u, y, z, u, y + width * 0.55, z - width);
        if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(new Float32Array(vertices), 3));
  geo.setIndex(faces);
  return geo;
}

export function lunaFlight(moth: Enemy | undefined, stars: boolean, ox: number, oz: number, aim: number, marks: number[]): void {
  const { warn, colour } = stars ? STARS : SHEAR;
  const geometry = shape(stars), material = additive(colour, 2.2), trail = col(colour, 2);
  const group = new Node(), dx = Math.sin(aim), dz = Math.cos(aim);
  const flights: { x: number; y: number; z: number; side: number; mesh: Mesh }[] = [];
  for (let i = 0; i < marks.length; i += 2) {
    const x = marks[i], z = marks[i + 1], side = i ? 1 : -1;
    const mesh = new Mesh(geometry, material);
    mesh.scale.setScalar(0);
    group.add(mesh);
    flights.push({ x, y: groundHeight(x, z), z, side, mesh });
  }
  G.scene.add(group);
  let time = 0, nextSpark = 0;
  addEffect({
    update(dt) {
      if (moth && (!moth.alive || moth.dazed > 0)) return false;
      if (moth?.frozen) return true;
      time += dt;
      const t = time / warn;
      if (t >= 1) return false;
      const arc = Math.sin(Math.PI * t);
      for (const { x, y, z, side, mesh } of flights) {
        if (stars) {
          // Hang just above the mark, then drop point first.
          mesh.position.set(x, y + 0.42 + 4.6 * (1 - t ** 4), z);
          mesh.rotation.y = aim + 3.6 * t;
          mesh.scale.setScalar(Math.min(1, t * 4));
        } else {
          const wing = side * (1.65 * (1 - t) + 1.8 * arc);
          mesh.position.set(ox + (x - ox) * t + wing * dz, y + 0.18 + 2.1 * (1 - t) + 0.55 * arc,
            oz + (z - oz) * t - wing * dx);
          mesh.rotation.set(0, aim + side * (1.5 - 2.4 * t), side * arc * 0.65);
          mesh.scale.setScalar(Math.min(1, t * 5));
        }
        if (time >= nextSpark) {
          const p = mesh.position;
          particles.glow.spawn({ x: p.x, y: p.y, z: p.z, life: 0.25, color: trail, size: 0.35, sizeEnd: 0 });
        }
      }
      if (time >= nextSpark) nextSpark = time + 0.04;
      return true;
    },
    dispose() {
      G.scene.remove(group);
      geometry.dispose();
      material.dispose();
    },
  });
}
