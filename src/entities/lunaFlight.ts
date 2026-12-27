// The ordinary slam rings still own the danger boundary. These marks ride the same warning clock.
import { additive } from '../core/effectGlow';
import { ECHO, SHEAR, STARS } from '../data/foes/lunaveil';
import { Mesh, Node, type Vec3 } from '../engine/api/index.ts';
import { addEffect, groundFlash, shockwave } from '../fx/effects';
import { burst, col, particles } from '../fx/particles';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import { lunaSilk, type Flight } from './lunaSilk';

export function lunaImpact(pos: Vec3, stars: boolean): void {
  const { radius, colour: color } = stars ? STARS : SHEAR;
  groundFlash(pos, { color, intensity: 1.5, radius, life: 0.34 });
  shockwave(pos, { color, intensity: 2, from: 0.12, to: radius, life: 0.42 });
  burst(pos, { color: stars ? 0xfff6bd : 0xf5e6ff, colorEnd: color, count: 12, life: 0.48,
    speed: stars ? 2 : 3.4, up: stars ? 7 : 3, size: 0.21 });
}

export function lunaFlight(moth: Enemy | undefined, form: Flight, ox: number, oz: number, aim: number, marks: number[]): void {
  const { warn, colour } = form === 'echo' ? ECHO : form === 'star' ? STARS : SHEAR;
  const geometry = lunaSilk(form), material = additive(0xffffff, 1), trail = col(colour, 2);
  material.vertexColors = true;
  const compass = form === 'star' ? lunaSilk('compass') : null;
  const group = new Node(), dx = Math.sin(aim), dz = Math.cos(aim);
  const flights: { x: number; y: number; z: number; side: number; mesh: Mesh }[] = [];
  for (let i = 0; i < marks.length; i += 2) {
    const x = marks[i], z = marks[i + 1], y = groundHeight(x, z);
    const mesh = new Mesh(geometry, material);
    mesh.scale.setScalar(0);
    group.add(mesh);
    if (compass) {
      const target = new Mesh(compass, material);
      target.position.set(x, y + 0.095, z);
      target.rotation.y = aim;
      target.scale.setScalar(STARS.radius * 0.88);
      group.add(target);
    }
    flights.push({ x, y, z, side: i ? 1 : -1, mesh });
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
        if (form === 'echo') {
          // Unfold once per beat. When marks overlap, the wider wings are the next to land.
          const span = ECHO.radius * (0.39 + 0.59 * t);
          mesh.position.set(x, y + 0.1, z);
          mesh.rotation.y = aim;
          mesh.scale.set(span * (1 - 0.25 * arc), 1, span);
          continue;
        }
        if (form === 'star') {
          const fall = t ** 4;
          const size = Math.min(1, t * 4);
          const length = size * (0.72 + 1.24 * fall);
          // Stretch the tail as it falls, keeping the lower point on course for the floor.
          mesh.position.set(x, y + 4.5 * (1 - fall) + 0.7 * length, z);
          mesh.rotation.y = aim + 3.6 * t;
          mesh.scale.set(size, length, size);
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
      compass?.dispose();
      material.dispose();
    },
  });
}
