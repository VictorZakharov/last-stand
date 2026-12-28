// Wrath as it's seen (from the owner: "skill 3 needs to uplift VFX"). It was a drawing of veins laid on the floor: nothing rose,
// nothing broke, nothing flew. Now his rage winds up him into his fists as he gathers it, and where they come down the floor
// itself gives: cracks run out from them white-hot, the paving is heaved up in plates behind their heads, and fire is
// blown out of them as they pass, a ring at a time. A hook has no ground under it: the air breaks behind the one it hits.
import { Mesh, Vec3, type Node } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import type { Player } from '../entities/player';
import { G } from '../state';
import { rand, TAU } from '../util';
import { inObstacle } from '../world/collision';
import { groundHeight } from '../world/ground';
import { crimsonGlow } from './crimsonArrow';
import { FLOOR, flames, tonguesOf, type Joint } from './brokenFloor';
import { addEffect } from './effects';
import { breakFloor, breakSamples, dustWall, plateAt, type Plate } from './heavedFloor';
import { lightStrip } from './lightStrip';
import { burstThrough, tornRing } from './thrustLane';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const WRATH_LOOK = tunable('wrathLook', {
  /** the rage winding up him: how wide a ribbon is, how far out it goes round (m), how many turns, how fast (rad/s), how bright */
  wide: 0.17, out: 0.62, turns: 1.25, winds: 8, rage: 0.75,
  /** how long the cracks glow (s), how wide a crack is where it begins (m), and how bright */
  glows: 2.1, crack: 0.085, light: 1,
});

/** the points a ribbon is drawn through, and the most of them (a quake's) */
const TURNS = 26, RIBBONS = 6;
const ribbons = () => lightStrip('wrath rage', TURNS, RIBBONS, true, crimsonGlow());

/** His rage wound up him from the floor into his fists for as long as `gathers` says how far it has come (0..1, null: let go),
 *  `form` a hook's 0, a slam's 1 or a quake's 2. */
export function rageRises(player: Player, form: number, gathers: () => number | null): void {
  const { joints } = player.model;
  if (!joints) return;
  const strip = ribbons(), many = 2 + 2 * form, fist = new Vec3();
  const path = Array.from({ length: TURNS }, () => new Vec3());
  G.scene.add(strip.mesh);
  let clock = 0, over = 0, share = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      const now = gathers();
      if (now === null || over > 0) over += dt;
      else share = now;
      const left = Math.max(0, 1 - over / 0.1), { x, z } = player.pos, floor = groundHeight(x, z) + 0.04;
      strip.mesh.visible = !player.eyes;
      strip.mat.opacity = WRATH_LOOK.rage * left * Math.min(1, share * 2.5);
      for (let i = 0; i < RIBBONS; i++) {
        ((i % 2 ? joints.handR : joints.handL) as Node).getWorldPosition(fist);
        const from = TAU * i / many + clock * WRATH_LOOK.winds, long = Math.min(1, 0.25 + share * 1.1);
        for (const [k, to] of path.entries()) {
          // (its head at the fist, its tail at the floor, wound in tight as it climbs)
          const u = k / (TURNS - 1) * long, turn = from - u * WRATH_LOOK.turns * TAU, off = WRATH_LOOK.out * u ** 0.7 * (1.25 - 0.4 * share);
          const near = 1 - u;
          to.set(x + (fist.x - x) * near * near + Math.sin(turn) * off, floor + (fist.y - floor) * near, z + (fist.z - z) * near * near + Math.cos(turn) * off);
        }
        strip.lay(path, i, i < many ? WRATH_LOOK.wide * (0.7 + 0.15 * form) : 0, 0);
      }
      return left > 0;
    },
    dispose: strip.dispose,
  }).update(0);
}

/** the fire a slam's and a quake's cracks throw up */
const BURNS = [{ many: 30, high: 0.85, starts: 0.45 }, { many: 54, high: 1.15, starts: 0.45 }] as const;

/** Cracks run out from `at` all round, or only `round` so much of it (rad) about `heading`. */
export function faults(at: Flat, radius: number, many: number, round = TAU, heading = Math.random() * TAU): Joint[][] {
  const lines: Joint[][] = [], first = round < TAU ? heading - round / 2 + round / many / 2 : heading;
  const run = (x: number, z: number, way: number, long: number, ran: number, wide: number, forks: boolean): void => {
    const steps = Math.max(3, Math.round(long / 0.34)), line: Joint[] = [];
    let heads = way;
    for (let i = 0; i <= steps; i++) {
      const left = 1 - i / steps;
      line.push({ x, z, ran, wide: Math.max(0.016, wide * left ** 0.8) });
      // (stone breaks straight and turns sharply: curved, they were a tree's roots)
      heads = way + (i % 2 ? 1 : -1) * rand(0.12, 0.62);
      if (forks && i > 1 && i < steps - 1 && Math.random() < 0.42) {
        run(x, z, way + (Math.random() < 0.5 ? -1 : 1) * rand(0.55, 1.05), long * left * rand(0.4, 0.75), ran, wide * 0.6 * left, false);
      }
      const step = long / steps * rand(0.75, 1.25);
      x += Math.sin(heads) * step;
      z += Math.cos(heads) * step;
      ran += step;
    }
    lines.push(line);
  };
  for (let i = 0; i < many; i++) {
    const way = first + (i + rand(-0.25, 0.25)) / many * round;
    run(at.x + Math.sin(way) * 0.1, at.z + Math.cos(way) * 0.1, way, radius * rand(0.72, 1.08), 0, WRATH_LOOK.crack, true);
  }
  return lines;
}

/** The plates round `at`, in rings each a little further out and tipped up from him who broke them. */
export function platesRound(at: Flat, radius: number, rings: number, keepOff: Flat, round = TAU, heading = Math.random() * TAU): Plate[] {
  const plates: Plate[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const out = radius * (0.3 + 0.27 * ring), many = Math.max(2, Math.round((8 + 5 * ring) * round / TAU));
    const first = round < TAU ? heading - round / 2 + round / many / 2 : Math.random() * TAU;
    for (let i = 0; i < many; i++) {
      const way = first + (i + rand(-0.22, 0.22)) / many * round, far = out * rand(0.9, 1.12);
      const x = at.x + Math.sin(way) * far, z = at.z + Math.cos(way) * far;
      // (none through his own legs, and none out of a pillar)
      if (Math.hypot(x - keepOff.x, z - keepOff.z) < 0.7 || inObstacle({ x, z }, 0.1)) continue;
      plates.push(plateAt(x, z, way, far, rand(0.3, 0.62) * (0.9 + 0.12 * ring)));
    }
  }
  return plates;
}

/** The floor broken from `at` out to `radius` by `player`'s two fists: `quake`, wider and a third ring of plates with it. */
export function floorBreaks(player: Player, at: Flat, radius: number, quake: boolean): void {
  const lines = faults(at, radius, quake ? 11 : 8);
  dustWall(at, radius, quake ? 40 : 24);
  breakFloor({
    at, lines, plates: platesRound(at, radius, quake ? 3 : 2, player.pos), lit: 'fire', runs: FLOOR.runs, glows: WRATH_LOOK.glows,
    light: WRATH_LOOK.light, strong: quake ? 1.35 : 0.9, eyes: player.eyes, tongues: tonguesOf(lines, at, BURNS[quake ? 1 : 0]),
  });
}

/** The air broken behind the one a hook hit at `at`, on the way it went: rings of light opening one after another, and what was
 *  knocked out of it. */
export function blownOut(at: Vec3, way: Flat, size: number, dimmed: number): void {
  const rings = [0.1, 0.7].map((along, i) => {
    const mesh = tornRing(0xff7a3a);
    mesh.position.set(at.x + way.x * along, at.y, at.z + way.z * along);
    mesh.rotation.y = Math.atan2(way.x, way.z);
    G.scene.add(mesh);
    return { mesh, born: 0.035 * i, wide: size * (1 - 0.18 * i) };
  });
  burstThrough(at, way, 1.35 * size);
  let clock = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      for (const { mesh, born, wide } of rings) {
        const t = Math.min(1, Math.max(0, (clock - born) / 0.34)), open = 1 - (1 - t) ** 3;
        mesh.scale.setScalar(wide * (0.2 + 0.8 * open));
        mesh.material.opacity = t > 0 ? 1.3 * dimmed * (1 - t) ** 1.4 : 0;
      }
      return clock < 0.42;
    },
    dispose() { for (const { mesh } of rings) { G.scene.remove(mesh); mesh.material.dispose(); } },
  }).update(0);
}

/** One of each, for the loading screen's warm-up. */
export function wrathSamples(): Mesh[] {
  const strip = ribbons(), burning = flames(BURNS[0].many);
  strip.mesh.visible = burning.mesh.visible = true;
  return [strip.mesh, burning.mesh, ...breakSamples(), tornRing(0xff7a3a)];
}
