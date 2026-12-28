// The floor broken by a blow: the cracks run out of it white-hot, fire standing up out of them as the break runs by, and what is
// blown out of it. Wrath's slam (fx/wrathBreaks.ts) and a Power Strike from the side (fx/cutSweep.ts) break it.
import { Attribute, DynamicDrawUsage, floats, Geometry, Mesh, Vec3 } from '../engine/api/index.ts';
import { additive } from '../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { rand, TAU } from '../util';
import { groundHeight } from '../world/ground';
import { lightStrip } from './lightStrip';
import { col, particles } from './particles';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const FLOOR = tunable('brokenFloor', {
  /** how fast the cracks run (m/s) */
  runs: 17,
  /** the fire blown out of them: how high a tongue stands (m), how long (s), and how fast its sparks leave (m/s) */
  flames: 1.35, burns: 0.46, jets: 6.5,
});

type Light = readonly [number, number, number];
/** What a break is lit by: its cracks' glow and core, how each of red, green and blue goes as it cools (a power of what's left), and
 *  the sparks out of it, hot and cold. */
export const BREAKS = {
  fire: { glow: [0.75, 0.16, 0.03], core: [4.2, 2.3, 1.1], cools: [0, 1.3, 2.6], hot: 0xffb050, cold: 0xd01c04 },
  storm: { glow: [0.05, 0.2, 0.95], core: [1.5, 2.7, 4.8], cools: [2.4, 1.3, 0], hot: 0xbfe0ff, cold: 0x2038ff },
  gold: { glow: [0.62, 0.32, 0.05], core: [3.9, 2.8, 1.2], cools: [0, 0.8, 2.2], hot: 0xffdc8a, cold: 0xb05008 },
} satisfies Record<string, { glow: Light; core: Light; cools: Light; hot: number; cold: number }>;
/** What a break of the floor is lit by. */
export type BreakLight = keyof typeof BREAKS;

const DARK: Light = [0, 0, 0];
/** the lines of points across a crack: its glow's edge, its glow, its core and back */
const ACROSS = [-3.4, -1, 0, 1, 3.4] as const;

/** Where one line of cracks goes: its joints, each with how far the break has run by then (m) and how wide it is there. */
export interface Joint { x: number; z: number; ran: number; wide: number }

/** The mesh of `lines`, dark till the break has run there (`lightTo`). */
export function crackMesh(lines: readonly Joint[][], lit: BreakLight = 'fire') {
  const { glow, core } = BREAKS[lit], lights = [DARK, glow, core, glow, DARK];
  const place: number[] = [], ran: number[] = [], index: number[] = [];
  for (const line of lines) for (const [i, joint] of line.entries()) {
    const before = line[Math.max(0, i - 1)], after = line[Math.min(line.length - 1, i + 1)];
    const long = Math.hypot(after.x - before.x, after.z - before.z) || 1, ax = (after.z - before.z) / long, az = -(after.x - before.x) / long;
    const k = ran.length;
    for (const out of ACROSS) {
      const x = joint.x + ax * out * joint.wide, z = joint.z + az * out * joint.wide;
      place.push(x, groundHeight(x, z) + 0.05, z);
      ran.push(joint.ran);
    }
    if (i) for (let n = k; n < k + ACROSS.length - 1; n++) index.push(n - 5, n, n + 1, n - 5, n + 1, n - 4);
  }
  const shape = new Geometry(), light = new Attribute(new Float32Array(ran.length * 3), 3).setUsage(DynamicDrawUsage);
  shape.setAttribute('position', floats(place, 3));
  shape.setAttribute('color', light);
  shape.setIndex(index);
  const material = additive(0xffffff, 1, 1);
  material.vertexColors = true;
  const mesh = new Mesh(shape, material);
  mesh.name = 'wrath cracks';
  mesh.frustumCulled = false;
  const lightTo = (head: number): void => {
    for (let i = 0; i < ran.length; i++) {
      const colour = lights[i % ACROSS.length], reached = Math.min(1, Math.max(0, (head - ran[i]) / 0.3));
      light.setXYZ(i, colour[0] * reached, colour[1] * reached, colour[2] * reached);
    }
    light.needsUpdate = true;
  };
  return { mesh, lightTo, dispose() { shape.dispose(); material.dispose(); } };
}

let fire: ReturnType<typeof textureFromCanvas> | null = null;
/** A tongue's light across it: pale at its heart, orange, then red to nothing, and gone at its tip. */
function flameGlow() {
  if (fire) return fire;
  const canvas = canvasOf(64), ctx = ctx2d(canvas), across = ctx.createLinearGradient(0, 0, 0, canvas.height);
  for (const [at, colour] of [[0, '#ffe2a8'], [0.14, '#ffb04a'], [0.38, '#f2550cb0'], [0.7, '#a8160440'], [1, '#60080000']] as const) {
    across.addColorStop(0.5 - at / 2, colour);
    across.addColorStop(0.5 + at / 2, colour);
  }
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const along = ctx.createLinearGradient(0, 0, canvas.width, 0);
  for (const [at, colour] of [[0, '#ffffff00'], [0.12, '#ffffffd0'], [0.45, '#ffffffc0'], [1, '#ffffff00']] as const) along.addColorStop(at, colour);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return fire = textureFromCanvas(canvas);
}

/** the points a tongue is drawn through */
const TONGUE = 9;
/** The strips `many` tongues are drawn in. */
export const flames = (many: number) => lightStrip('floor flames', TONGUE, many, true, flameGlow());

/** How a break burns: how many tongues it throws up, how high (a share of `FLOOR.flames`), and how far the break has run where the
 *  first may stand (m). */
export interface Burning { many: number; high: number; starts: number; /** the way round `from` the wind of a cut blows them (1 to his left) */ blown?: 1 | -1 }

/** Fire standing up out of the cracks of `lines` as the break runs by, for `at`'s clock (s): drawn by the returned function. */
export function tonguesOf(lines: readonly Joint[][], from: Flat, { many, high, starts, blown }: Burning) {
  const strip = flames(many), joints = lines.flat().filter((joint) => joint.ran > starts);
  const tongues = Array.from({ length: many }, () => {
    const { x, z, ran } = joints[Math.floor(Math.random() * joints.length)], far = Math.hypot(x - from.x, z - from.z) || 1;
    return {
      x, z, floor: groundHeight(x, z), born: ran / FLOOR.runs + rand(0, 0.07), life: FLOOR.burns * rand(0.65, 1.2),
      high: FLOOR.flames * (blown ? 0.3 + 1.1 * Math.random() ** 1.7 : rand(0.45, 1.15)) * high, lean: blown ? rand(0.1, 1.5) : rand(0.1, 0.5), stout: blown ? rand(0.16, 0.42) : rand(0.13, 0.3), sways: rand(0, TAU),
      ax: blown ? blown * (z - from.z) / far : (x - from.x) / far, az: blown ? -blown * (x - from.x) / far : (z - from.z) / far,
    };
  });
  const path = Array.from({ length: TONGUE }, () => new Vec3());
  const ends = Math.max(...tongues.map(({ born, life }) => born + life));
  G.scene.add(strip.mesh);
  return {
    burn(clock: number, dimmed: number): void {
      strip.mesh.visible = clock < ends;
      if (!strip.mesh.visible) return;
      strip.mat.opacity = dimmed;
      for (const [i, one] of tongues.entries()) {
        const t = Math.min(1, Math.max(0, (clock - one.born) / one.life));
        // (up in a tenth of its time, then torn off the floor at its foot as it goes out)
        const tall = one.high * Math.min(1, t * 9) * (1 - 0.25 * t), foot = one.high * 0.55 * Math.max(0, t - 0.35), wide = t > 0 ? one.high * one.stout * (1 - t) ** 0.7 : 0;
        for (const [k, to] of path.entries()) {
          const u = k / (TONGUE - 1), bent = one.lean * u * u + 0.07 * u * Math.sin(one.sways + clock * 19 - u * 5);
          to.set(one.x + one.ax * bent, one.floor + foot + (tall - foot * 0.5) * u, one.z + one.az * bent);
        }
        strip.lay(path, i, wide, 0);
      }
    },
    dispose: strip.dispose,
  };
}

/** Sparks and grit blown out of the floor at (x, z), `strong` a slam's 1. */
export function jet(x: number, z: number, away: Flat, strong: number, lit: BreakLight = 'fire'): void {
  const y = groundHeight(x, z) + 0.05, hot = col(BREAKS[lit].hot, 2.6), cold = col(BREAKS[lit].cold, 0.35);
  for (let i = 0; i < 4; i++) {
    const up = FLOOR.jets * strong * rand(0.4, 1.15), out = rand(0.5, 2.6);
    particles.glow.spawn({
      x: x + rand(-0.12, 0.12), y, z: z + rand(-0.12, 0.12), vx: away.x * out + rand(-0.5, 0.5), vy: up, vz: away.z * out + rand(-0.5, 0.5),
      life: rand(0.35, 0.8), size: rand(0.025, 0.055), sizeEnd: 0.012, color: hot, colorEnd: cold, gravity: 11, drag: 1.2,
    });
  }
  for (let i = 0; i < 3; i++) {
    particles.smoke.spawn({
      x, y, z, vx: away.x * rand(1, 4) + rand(-0.8, 0.8), vy: rand(2.5, 6.5) * strong, vz: away.z * rand(1, 4) + rand(-0.8, 0.8),
      life: rand(0.6, 1.1), size: rand(0.05, 0.13), sizeEnd: 0.05, color: col(0x4b443c), alpha: 1, gravity: 15, drag: 0.4,
    });
  }
  particles.smoke.spawn({
    x, y: y + 0.45, z, vx: away.x * 1.6, vy: rand(0.6, 1.5), vz: away.z * 1.6,
    life: rand(0.8, 1.3), size: 0.35, sizeEnd: rand(1.1, 1.7), color: col(0x2c2621), alpha: 0.42, drag: 2,
  });
}
