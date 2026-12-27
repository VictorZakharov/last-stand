// The ordinary slam rings still own the danger boundary. These marks ride the same warning clock.
import { additive } from '../core/effectGlow';
import { ECHO, FLOCK, FLOCK_TIME, SHEAR, STARS } from '../data/foes/lunaveil';
import { DynamicDrawUsage, InstancedMesh, Mesh, Node, type Vec3 } from '../engine/api/index.ts';
import { addEffect, groundFlash, shockwave } from '../fx/effects';
import { burst, col, particles } from '../fx/particles';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import type { Enemy } from './enemy';
import { butterflyWing, flyFlock, venomPool } from './lunaButterflies';
import { dropStar, lunaSilk, type Flight } from './lunaSilk';

export function lunaSwarm(moth: Enemy | undefined, ox: number, oz: number, x: number, z: number, count: number): void {
  const wing = new Node(), group = new Node();
  const silk = additive(0xffffff, 1), venom = additive(0xffffff, 1);
  silk.vertexColors = venom.vertexColors = true;
  const wings = new InstancedMesh(butterflyWing(), silk, count * 2);
  wings.instanceMatrix.setUsage(DynamicDrawUsage);
  wings.frustumCulled = false;
  wings.raycast = () => undefined;
  const pool = new Mesh(venomPool(), venom);
  const y = groundHeight(x, z), oy = groundHeight(ox, oz);
  group.name = 'lunaveilFlock';
  group.position.set(x, 0, z);
  pool.position.set(0, y + 0.085, 0);
  pool.scale.setScalar(FLOCK.radius);
  group.add(wings, pool);
  G.scene.add(group);
  const life = FLOCK_TIME - FLOCK.gather;
  let t = 0;
  flyFlock(wings, wing, t, ox - x, oy, oz - z, 0, y, 0);
  addEffect({
    update(dt) {
      if (moth && (!moth.alive || moth.dazed > 0)) return false;
      if (moth?.frozen) return true;
      t += dt;
      if (t >= life) return false;
      flyFlock(wings, wing, t, ox - x, oy, oz - z, 0, y, 0);
      const pulse = (t - FLOCK.flight) / FLOCK.every;
      venom.opacity = t < FLOCK.flight ? 0.52 + 0.48 * t / FLOCK.flight
        : (0.8 + 0.2 * Math.cos(pulse * Math.PI * 2)) * Math.min(1, (life - t) / FLOCK.recover);
      return true;
    },
    dispose() {
      G.scene.remove(group);
      wings.dispose();
      wings.geometry.dispose();
      pool.geometry.dispose();
      silk.dispose();
      venom.dispose();
    },
  });
}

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
    mesh.position.set(x, y + 0.1, z);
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
          mesh.rotation.y = aim;
          mesh.scale.set(span * (1 - 0.25 * arc), 1, span);
          continue;
        }
        if (form === 'star') {
          dropStar(mesh, t, y, aim);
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
