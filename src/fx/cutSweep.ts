// A Power Strike from the side as it's seen (from the owner: "side swings are not triple A VFX"). It was a hoop of light painted
// on the floor under a hairline in the air. Now the cut itself is seen: a crescent of torn fire bursts out of the blade's
// way at the height it went, one sheet along its way and one standing on it, and the floor under it is torn open along the same arc, fire
// standing out of the break behind the blade. All of it goes by the blade's own clock (combat/powerSweep.ts).
import { Attribute, Mesh, type Node, type Vec3 } from '../engine/api/index.ts';
import { powerSwept } from '../combat/powerSweep';
import { tunable } from '../core/tuning';
import { G } from '../state';
import { clamp, rand, smooth } from '../util';
import { groundHeight } from '../world/ground';
import { crackMesh, jet, tonguesOf, type Joint } from './brokenFloor';
import { addEffect } from './effects';
import { col, particles } from './particles';
import { sweepGeometry, sweepMaterial } from './sweepLook';

export const CUT_SWEEP = tunable('cutSweep', {
  /** how high the crescent goes (m), how far past his reach it bursts before it's gone (m), how long each part of it lasts (s) */
  high: 1.12, bursts: 0.5, lives: 0.36,
  /** how deep its fire lies behind the edge, and how high it stands on the edge (m) */
  deep: 1.75, stands: 0.9,
  /** how bright it is, and how much of that through his own eyes, where it's near */
  light: 1.7, eyes: 1.25,
  /** where the floor is torn (a share of his reach), how wide the break is (m), and how long it glows (s) */
  tears: 0.8, crack: 0.075, glows: 1.5,
});
/** the points along the arc; the two sheets, the one in the blade's way and the one standing on it: how bright each is */
const COLUMNS = 64, SHEETS = [1, 0.7] as const;
/** the fire over the break: how fast it runs is the blade's, so its joints are told in this many metres a second */
const PACE = 17;

type Flat = Pick<Vec3, 'x' | 'z'>;
/** A cut across: from him, the way he faces, going to his left (1) or right (-1), `across` in all (rad), to `reach` (m), with a
 *  weapon of `pace`. */
export interface Cut { from: Flat; facing: number; side: 1 | -1; across: number; reach: number; pace: number; eyes: boolean }

/** The mesh of one cut's fire. */
function sheetMesh(): Mesh {
  const mesh = new Mesh(sweepGeometry(SHEETS.length, COLUMNS), sweepMaterial);
  mesh.name = 'cut sweep';
  mesh.frustumCulled = false;
  return mesh;
}

/** A cut's fire and its broken floor, for the warm-up. */
export const cutSweepSamples = (): Node[] => [sheetMesh()];

/** The break in the floor under the cut: one jagged line round him, and short ones running on out of it. */
function breakUnder({ from, facing, side, across, reach, pace }: Cut): Joint[][] {
  const main: Joint[] = [], lines = [main], steps = Math.round(across * reach / 0.34);
  for (let i = 0; i <= steps; i++) {
    const share = i / steps, round = (share - 0.5) * across, way = facing + side * round;
    const far = reach * CUT_SWEEP.tears * (1 + (i % 2 ? 1 : -1) * rand(0.012, 0.05));
    const joint = {
      x: from.x + Math.sin(way) * far, z: from.z + Math.cos(way) * far, ran: powerSwept(round, pace) * PACE,
      wide: Math.max(0.014, CUT_SWEEP.crack * Math.sin(Math.PI * clamp(share, 0.04, 0.96)) ** 0.6),
    };
    main.push(joint);
    if (i % 2 && i < steps - 1) {
      const branch: Joint[] = [joint], long = rand(0.35, 0.95), heads = way + side * rand(0.3, 0.9);
      for (let k = 1; k <= 3; k++) {
        const turn = heads + (k % 2 ? 1 : -1) * rand(0.1, 0.4), last = branch[k - 1];
        branch.push({ x: last.x + Math.sin(turn) * long / 3, z: last.z + Math.cos(turn) * long / 3, ran: last.ran + long / 3, wide: Math.max(0.012, joint.wide * 0.6 * (1 - k / 3)) });
      }
      lines.push(branch);
    }
  }
  return lines;
}

/** The cut let go: called as the blade crosses his middle, half of the way behind it already. */
export function sweepCut(cut: Cut): void {
  const { from, facing, side, across, reach, pace, eyes } = cut, mesh = sheetMesh(), dimmed = eyes ? CUT_SWEEP.eyes : 1;
  const place = mesh.geometry.getAttribute('position') as Attribute, told = mesh.geometry.getAttribute('color') as Attribute;
  const laid = mesh.geometry.getAttribute('uv') as Attribute, seed = rand(0, 40);
  const lines = breakUnder(cut), cracks = crackMesh(lines), fire = tonguesOf(lines, from, { many: 46, high: 0.72, starts: -Infinity, blown: side });
  const passed = Array.from({ length: COLUMNS }, (_, i) => powerSwept((i / (COLUMNS - 1) - 0.5) * across, pace));
  const floor = groundHeight(from.x, from.z), shares = Array.from({ length: 9 }, (_, i) => (i + 0.5) / 9);
  G.scene.add(mesh, cracks.mesh);
  let clock = 0;
  const lay = (): void => {
    let k = 0;
    const put = (x: number, y: number, z: number, along: number, age: number, over: number, light: number): void => {
      place.setXYZ(k, x, y, z);
      laid.setXY(k, along, 0);
      told.setXYZ(k++, age, over, light);
    };
    for (const [which, bright] of SHEETS.entries()) for (let c = 0; c < COLUMNS; c++) {
      const share = c / (COLUMNS - 1), way = facing + side * (share - 0.5) * across, sin = Math.sin(way), cos = Math.cos(way);
      const since = clock - passed[c], age = clamp(since / CUT_SWEEP.lives, 0, 1), ends = Math.sin(Math.PI * share) ** 0.6;
      // (thrown out fast and slowing, and rising a little as fire does)
      const outer = reach + CUT_SWEEP.bursts * (1 - (1 - age) ** 3), high = floor + CUT_SWEEP.high + 0.2 * age * age;
      const light = since > 0 ? CUT_SWEEP.light * dimmed * bright * smooth(clamp(Math.min(share, 1 - share) / 0.1, 0, 1)) : 0;
      // (the licks lie back from the blade: more of the arc is behind them)
      const along = seed + which * 31 - share * across * reach;
      if (which) put(from.x + sin * outer, high + CUT_SWEEP.stands * ends, from.z + cos * outer, along, age, 0, light);
      else put(from.x + sin * (outer - CUT_SWEEP.deep * ends), high, from.z + cos * (outer - CUT_SWEEP.deep * ends), along, age, 0, light);
      put(from.x + sin * outer, high - which * 0.06, from.z + cos * outer, along, age, 1, light);
    }
    place.needsUpdate = told.needsUpdate = laid.needsUpdate = true;
  };
  const ends = Math.max(CUT_SWEEP.glows, passed[COLUMNS - 1] + CUT_SWEEP.lives + 0.1);
  addEffect({
    update(dt: number) {
      clock += dt;
      sweepMaterial.uniforms.uClock.value = G.time % 64;
      lay();
      cracks.lightTo(clock * PACE);
      const spent = Math.min(1, clock / CUT_SWEEP.glows);
      cracks.mesh.material.color.setRGB(1, (1 - spent) ** 1.3, (1 - spent) ** 2.6);
      cracks.mesh.material.opacity = (eyes ? 0.6 : 1) * (0.25 + 0.75 * Math.exp(-clock * 3)) * (1 - spent ** 3);
      fire.burn(clock, eyes ? 0.8 : 1);
      // (what the blade's wind tears up as it comes by)
      while (shares.length && powerSwept((shares[0] - 0.5) * across, pace) <= clock) {
        const way = facing + side * (shares.shift()! - 0.5) * across, away = { x: Math.sin(way), z: Math.cos(way) };
        const x = from.x + away.x * reach * CUT_SWEEP.tears, z = from.z + away.z * reach * CUT_SWEEP.tears;
        jet(x, z, away, 0.62);
        // (dust and embers driven on the way it went, off the floor and out)
        const on = { x: Math.cos(way) * side, z: -Math.sin(way) * side };
        for (let i = 0; i < 9; i++) {
          const fast = rand(3, 9), out = rand(1, 4.5);
          particles.glow.spawn({
            x: x + rand(-0.4, 0.4), y: floor + CUT_SWEEP.high + rand(-0.25, 0.25), z: z + rand(-0.4, 0.4), vx: on.x * fast + away.x * out, vy: rand(-0.4, 1.8),
            vz: on.z * fast + away.z * out, life: rand(0.35, 1), size: rand(0.02, 0.055), sizeEnd: 0.008,
            color: col(0xffb858, 2.9 * dimmed), colorEnd: col(0xe02a06, 0.4), gravity: rand(-0.6, 4), drag: 3,
          });
        }
        particles.smoke.spawn({ x, y: floor + 0.35, z, vx: away.x * 3.4 + on.x * 2, vy: rand(0.3, 0.9), vz: away.z * 3.4 + on.z * 2,
          life: rand(0.5, 0.9), size: 0.4, sizeEnd: rand(1, 1.6), color: col(0x5a4c3e), alpha: 0.36, drag: 3.2 });
      }
      return clock < ends;
    },
    dispose() {
      G.scene.remove(mesh, cracks.mesh);
      mesh.geometry.dispose();
      cracks.dispose();
      fire.dispose();
    },
  }).update(0);
}
