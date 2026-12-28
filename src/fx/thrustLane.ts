// A Power Strike's thrust as it's seen (from the owner: "need better VFX for poke power strike... to indicate why foes in the
// line suddenly died... and preview a line attack before I release cursor"). Held, its lane lies on the ground before him, a
// spearhead filling as he gathers, gold once it will run all of it through. Let go, a spear of light runs down that same lane,
// the air breaking in rings behind its point, and each foe is burst through as the point comes to him, never all at once.
import { type Geometry, type Mesh, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { TAU } from '../util';
import { groundHeight } from '../world/ground';
import { addEffect } from './effects';
import { col, debris, particles, smokePuff } from './particles';
import { GOLD, groundMesh, HOT, laneGround, layBurnt, lit, shapeOf, type Lane, type Lit } from './strikeGround';

export const THRUST_LANE = tunable('thrustLane', {
  /** how fast the spear's point runs (m/s), how long it is (m) and wide, and once it has gone the whole way how long the lane
   *  burns and the spear hangs over it, thinning (s): gone with its point, nothing said why the last of them fell */
  speed: 62, long: 7, wide: 0.2, burns: 0.6, hangs: 0.24,
  /** how wide the rings it breaks in the air open (m), and how far apart they are */
  rings: 0.42, apart: 1.3,
});
let spearShape: Geometry | null = null, ringShape: Geometry | null = null;

/** A spear of light down +z, its point at 0 and its tail at -1: blades crossed on its line, so it's seen from any side. */
function spear(): Geometry {
  if (spearShape) return spearShape;
  const xyz: number[] = [], rgb: number[] = [], index: number[] = [], parts = 16, blades = 3;
  for (let blade = 0; blade < blades; blade++) {
    const turn = Math.PI * blade / blades, c = Math.cos(turn), s = Math.sin(turn);
    for (let j = 0; j <= parts; j++) {
      // (widest just behind its point, a long thin tail)
      const t = j / parts, wide = t < 0.14 ? t / 0.14 : (1 - (t - 0.14) / 0.86) ** 1.6, k = xyz.length / 3;
      for (const side of [-1, 0, 1]) {
        xyz.push(c * side * wide, s * side * wide, -t);
        const light = side ? 0 : 0.9 + 3.4 * (1 - t) ** 1.5;
        rgb.push(light, light, light);
      }
      if (j) for (let n = k; n < k + 2; n++) index.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
    }
  }
  return spearShape = shapeOf(xyz, rgb, index);
}

/** A ring broken in the air, facing +z and swept back at its rim, torn so no two parts of it are as bright. */
function ring(): Geometry {
  if (ringShape) return ringShape;
  const xyz: number[] = [], rgb: number[] = [], index: number[] = [], parts = 48;
  for (let i = 0; i <= parts; i++) {
    const a = TAU * i / parts, c = Math.cos(a), s = Math.sin(a), k = i * 3;
    const torn = 0.45 + 0.55 * Math.sin(a * 3 + 0.8) ** 2 * (0.6 + 0.4 * Math.sin(a * 7));
    for (const [r, back, light] of [[0.72, 0.1, 0], [0.94, -0.04, 1.7], [1, -0.16, 0]]) {
      xyz.push(c * r, s * r, back);
      rgb.push(light * torn, light * torn, light * torn);
    }
    if (i) for (let n = k; n < k + 2; n++) index.push(n - 3, n, n + 1, n - 3, n + 1, n - 2);
  }
  return ringShape = shapeOf(xyz, rgb, index);
}

/** That ring in `colour`, unlit until it's posed (a hook of Wrath's too). */
export const tornRing = (colour: number): Lit => lit(ring(), colour, 'torn ring');

/** The spear as it runs down the lane: over the bodies it goes through, or the first of them hid it from behind him. */
function shaftMesh(): Lit {
  const mesh = lit(spear(), HOT, 'thrust spear');
  mesh.material.depthTest = false;
  return mesh;
}

/** One of each, for the loading screen's warm-up. */
export const thrustSamples = (): Mesh[] => [lit(ring(), GOLD, 'thrust ring'), shaftMesh()];

/** One of those run through: how far along the lane he is, and what's shown as the point comes to him. */
export interface Through { along: number; burst(): void }

/** The thrust let go down `lane`, `high` over the ground. */
export function runLane(lane: Lane, high: number, through: readonly Through[]): void {
  const { from, way, far } = lane, { speed, long, wide, burns, hangs, apart } = THRUST_LANE;
  const heading = Math.atan2(way.x, way.z), eyes = G.player?.eyes ? 0.8 : 1;
  const at = (along: number, up: number): Vec3 => {
    const x = from.x + way.x * along, z = from.z + way.z * along;
    return new Vec3(x, groundHeight(x, z) + up, z);
  };
  const ground = groundMesh(), laid = laneGround(lane), shaft = shaftMesh();
  shaft.rotation.y = heading;
  G.scene.add(ground, shaft);
  const rings: { mesh: Lit; along: number; born: number }[] = [];
  const waiting = [...through].sort((one, other) => one.along - other.along);
  const starts = 1.3;
  let point = starts, next = starts + 0.5, clock = 0, dusted = starts;
  const effect = addEffect({
    update(dt: number) {
      clock += dt;
      point = Math.min(far, starts + clock * speed);
      const over = Math.max(0, clock - (far - starts) / speed);
      while (waiting.length && waiting[0].along <= point) waiting.shift()!.burst();
      const spent = Math.min(1, over / hangs), length = Math.min(long, point - starts + 0.6);
      shaft.position.copy(at(point, high));
      shaft.scale.set(wide * (1 - 0.8 * spent), wide * (1 - 0.8 * spent), length);
      shaft.material.opacity = eyes * (1 - spent) ** 1.4;
      for (; next < point; next += apart) {
        const mesh = lit(ring(), GOLD, 'thrust ring');
        mesh.position.copy(at(next, high));
        mesh.rotation.y = heading;
        G.scene.add(mesh);
        rings.push({ mesh, along: next, born: clock });
      }
      for (const { mesh, along, born } of rings) {
        const t = Math.min(1, (clock - born) / 0.32), open = 1 - (1 - t) ** 3;
        mesh.scale.setScalar((0.2 + 0.8 * open) * THRUST_LANE.rings * (1 - 0.35 * along / far));
        mesh.material.opacity = 0.8 * eyes * (1 - t) ** 1.5;
      }
      // (the ground torn up under it as it goes by)
      for (; dusted < point; dusted += 0.55) {
        const low = at(dusted, 0.05);
        debris(low, { count: 3, speed: 3.2, size: 0.09 });
        smokePuff(low, { count: 1, color: 0x2e2820, size: 0.5, sizeEnd: 1.5, speed: 0.9, life: 0.8 });
      }
      // (burnt down its middle, going out from him on)
      layBurnt(ground, laid, point, 2.6 * eyes, 1.6 * over / burns);
      return over < burns;
    },
    dispose() {
      for (const { mesh } of rings) { G.scene.remove(mesh); mesh.material.dispose(); }
      G.scene.remove(ground, shaft);
      ground.geometry.dispose();
      ground.material.dispose();
      shaft.material.dispose();
    },
  });
  effect.update(0);
}

/** Light and splinters thrown out of the far side of one run through at `at`, on down the lane. */
export function burstThrough(at: Vec3, way: Pick<Vec3, 'x' | 'z'>, size: number): void {
  const hot = col(HOT, 3.6), cold = col(0xff4a0c, 0.4);
  for (let i = 0; i < 26; i++) {
    const wide = Math.random() ** 1.4 * 0.34, turn = Math.random() * TAU, speed = 5 + Math.random() * 11;
    const aside = Math.cos(turn) * wide;
    particles.glow.spawn({ x: at.x, y: at.y, z: at.z, vx: (way.x + way.z * aside) * speed, vy: Math.sin(turn) * wide * speed + 0.8,
      vz: (way.z - way.x * aside) * speed, life: 0.16 + Math.random() * 0.3, size: 0.06 * size, sizeEnd: 0.005, color: hot, colorEnd: cold,
      gravity: 9, drag: 2.6 });
  }
}
