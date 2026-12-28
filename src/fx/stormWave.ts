// Thunder Crescent as it's seen: the floor torn open down its lane as fast as it runs, slabs heaved up either side, and a wall of
// lightning standing on the break, bolts leaping between its horns and up off the floor. It was a faint arc over a blue disc,
// and nothing in its way so much as moved.
import { Vec3 } from '../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { rand } from '../util';
import { inObstacle } from '../world/collision';
import { groundHeight } from '../world/ground';
import type { Joint } from './brokenFloor';
import { breakFloor, breakSamples, plateAt, type Plate } from './heavedFloor';
import { addEffect } from './effects';
import { lightStrip } from './lightStrip';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const STORM_WAVE = tunable('stormWave', {
  /** how high its bolts stand (m), how thick one is, how bright, and how often they leap anew (s) */
  high: 1.6, thick: 0.13, light: 0.85, leaps: 0.05,
  /** how wide the rent is down its middle (m), how long it glows (s), and a slab this often along either side (m) */
  rent: 0.12, glows: 1.7, slabs: 0.95,
});

/** the bolts from horn to horn, those standing up off the floor, and the points each is drawn through */
const ACROSS = 5, STANDING = 8, POINTS = 26;

let bolt: ReturnType<typeof textureFromCanvas> | null = null;
/** A bolt's light across it: white at its heart, blue about it, violet to nothing. */
function boltGlow() {
  if (bolt) return bolt;
  const canvas = canvasOf(8, 64), ctx = ctx2d(canvas), across = ctx.createLinearGradient(0, 0, 0, 64);
  for (const [at, colour] of [[0, '#ffffff'], [0.07, '#d8f0ff'], [0.16, '#4c9cffc0'], [0.42, '#2a46ff40'], [1, '#2010a000']] as const) {
    across.addColorStop(0.5 - at / 2, colour);
    across.addColorStop(0.5 + at / 2, colour);
  }
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 8, 64);
  return bolt = textureFromCanvas(canvas);
}
const bolts = (many = ACROSS + STANDING) => lightStrip('storm wave', POINTS, many, true, boltGlow());

/** Bolts broken anew: their kinks, on kinks (broken by one size of them, a bolt was a bent wire). */
function kinked() {
  const kinks = [2, 5, 11, 25].map((every) => ({ every, off: Array.from({ length: every + 1 }, () => new Vec3()) }));
  return {
    anew(): void { for (const { off } of kinks) for (const to of off) to.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); },
    bend(at: Vec3, u: number, jag: number): void {
      for (const { every, off } of kinks) {
        const on = u * every, k = Math.min(every - 1, Math.floor(on)), t = on - k, much = jag * 2.4 / Math.sqrt(every) * Math.min(1, u * 8, (1 - u) * 8);
        at.addScaledVector(off[k], much * (1 - t)).addScaledVector(off[k + 1], much * t);
      }
    },
  };
}

/** A bolt struck from `from` to `to`, thick at its root and forked, for `lasts` seconds: it leaps anew as it hangs. */
export function strikeBolt(from: Vec3, to: Vec3, { thick, lasts, forks }: { thick: number; lasts: number; forks: number }): void {
  const strip = bolts(1 + forks), path = Array.from({ length: POINTS }, () => new Vec3()), main = path.map(() => new Vec3()), end = new Vec3(), kinks = kinked();
  const jag = Math.min(0.42, from.distanceTo(to) * 0.1);
  G.scene.add(strip.mesh);
  strip.mesh.visible = true;
  let clock = 0, next = 0;
  addEffect({
    update(dt: number) {
      clock += dt;
      if ((next -= dt) <= 0) {
        next = STORM_WAVE.leaps;
        for (let i = 0; i <= forks; i++) {
          const root = i ? Math.floor(rand(0.15, 0.7) * POINTS) : 0;
          if (i) end.copy(to).sub(from).multiplyScalar(rand(0.2, 0.4)).add(main[root]).add(_out.set(rand(-1, 1), rand(-0.6, 0.6), rand(-1, 1)).multiplyScalar(jag * 1.8));
          kinks.anew();
          for (const [k, at] of path.entries()) {
            const u = k / (POINTS - 1);
            at.copy(i ? main[root] : from).lerp(i ? end : to, u);
            kinks.bend(at, u, i ? jag * 0.5 : jag);
            if (!i) main[k].copy(at);
          }
          strip.lay(path, i, thick * (i ? 0.5 : 1), 0);
        }
      }
      strip.mat.opacity = STORM_WAVE.light * Math.max(0, 1 - (clock / lasts) ** 2);
      return clock < lasts;
    },
    dispose: strip.dispose,
  }).update(0);
}
const _out = new Vec3();

/** The wall of lightning on the wave: `edge` a place on its front (-1 its right horn, 1 its left), `way` where it runs. */
export function stormWall(way: Flat, edge: (u: number, out: Vec3) => Vec3) {
  const strip = bolts(), path = Array.from({ length: POINTS }, () => new Vec3()), from = new Vec3(), to = new Vec3();
  const all = Array.from({ length: ACROSS + STANDING }, () => Array.from({ length: POINTS }, () => new Vec3()));
  const thick = all.map(() => 1), last = new Vec3(), moved = new Vec3();
  G.scene.add(strip.mesh);
  let next = 0;
  const kinks = kinked();
  const leap = (): void => {
    for (const [i, points] of all.entries()) {
      const across = i < ACROSS, foot = rand(-0.95, 0.95), jag = across ? 0.13 : 0.2;
      // (each from horn to horn, or only part of the way)
      const starts = i ? rand(-1, 0.1) : -1, stops = i ? starts + rand(0.6, 0.9) : 1, lifts = rand(0.02, 0.2);
      kinks.anew();
      thick[i] = i ? rand(0.35, 1.05) : 1.5;
      const tall = STORM_WAVE.high * (1 - 0.6 * foot * foot) * rand(0.55, 1.1);
      for (const [k, at] of points.entries()) {
        const u = k / (POINTS - 1);
        if (across) edge(starts + (stops - starts) * u, at).y += Math.sin(u * Math.PI) * STORM_WAVE.high * lifts * 0.6;
        else {
          edge(foot, from);
          from.y = groundHeight(from.x, from.z);
          edge(foot * 0.6, to);
          at.copy(from).lerp(to, u * 0.5);
          at.y = from.y + tall * u;
          at.x -= way.x * 0.5 * u * u;
          at.z -= way.z * 0.5 * u * u;
        }
        kinks.bend(at, u, jag);
      }
    }
    edge(0, last);
  };
  return {
    /** Moved on with the wave, as bright as `fade` has it. */
    run(dt: number, fade: number): void {
      strip.mesh.visible = fade > 0.01;
      if ((next -= dt) <= 0) { next = STORM_WAVE.leaps; leap(); }
      strip.mat.opacity = STORM_WAVE.light * fade;
      // (carried on with it between leaps, or they trailed a step behind)
      edge(0, moved).sub(last);
      for (const [i, points] of all.entries()) {
        for (const [k, at] of path.entries()) at.copy(points[k]).add(moved);
        strip.lay(path, i, STORM_WAVE.thick * thick[i], 0);
      }
    },
    dispose: strip.dispose,
  };
}

/** The floor torn open from `at` along `way` as the wave runs down it, `half` its half width (m), as far as `far` lets it. */
export function stormRent(at: Flat, way: Flat, { far, half, speed, eyes }: { far: number; half: number; speed: number; eyes: boolean }): void {
  const heading = Math.atan2(way.x, way.z), lines: Joint[][] = [], plates: Plate[] = [];
  const run = (x: number, z: number, turn: number, long: number, ran: number, wide: number, forks: boolean): void => {
    const steps = Math.max(3, Math.round(long / 0.45)), line: Joint[] = [];
    for (let i = 0; i <= steps; i++) {
      const left = 1 - i / steps;
      line.push({ x, z, ran, wide: Math.max(0.014, wide * left ** (forks ? 0.35 : 0.9)) });
      if (forks && i && i < steps && Math.random() < 0.62) {
        run(x, z, turn + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.05), half * rand(0.5, 1.15), ran, wide * 0.5, false);
      }
      const heads = turn + (i % 2 ? 1 : -1) * rand(0.1, 0.6), step = long / steps;
      x += Math.sin(heads) * step;
      z += Math.cos(heads) * step;
      ran += step;
    }
    lines.push(line);
  };
  run(at.x, at.z, heading, far, 0, STORM_WAVE.rent, true);
  for (let along = 0.5; along < far - 0.3; along += STORM_WAVE.slabs) for (const side of [1, -1]) {
    const on = along + rand(-0.3, 0.3), out = side * half * rand(0.22, 0.75), x = at.x + way.x * on + way.z * out, z = at.z + way.z * on - way.x * out;
    if (!inObstacle({ x, z }, 0.1)) plates.push(plateAt(x, z, heading + side * 1.1, on, rand(0.28, 0.58)));
  }
  breakFloor({ at, lines, plates, lit: 'storm', runs: speed, glows: STORM_WAVE.glows, light: 1, strong: 0.8, eyes });
}

/** One of each, for the loading screen's warm-up. */
export function stormSamples() {
  const { mesh } = bolts();
  mesh.visible = true;
  return [mesh, ...breakSamples()];
}
