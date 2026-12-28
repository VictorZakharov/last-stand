// Bull Rush as it's seen: the floor broken under his boot at the push-off and at each stride, the dust he tears up standing in his
// wake, and at the stop the ground ahead burst open the way he was going. It was flat rings drawn on the floor.
import type { Mesh, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { rand } from '../util';
import { groundHeight } from '../world/ground';
import { breakFloor, breakSamples, dustWall, plateAt } from './heavedFloor';
import { col, particles } from './particles';
import { faults, platesRound } from './wrathBreaks';

type Flat = Pick<Vec3, 'x' | 'z'>;

export const CHARGE_LOOK = tunable('chargeLook', {
  /** how far the floor breaks at the push-off, at a stride and ahead of the stop (m), and how far round that last goes (rad) */
  off: 1.7, stride: 1.25, stop: 4.2, round: 2.3,
  /** how long each length of the furrow behind him is (m) */
  tears: 1.1,
});

/** The floor broken at `at` by a boot driving him on along `way`: `hard` the push-off, else a stride. */
export function bootBreaks(at: Flat, way: Flat, hard: boolean, eyes: boolean): void {
  const back = Math.atan2(-way.x, -way.z), radius = hard ? CHARGE_LOOK.off : CHARGE_LOOK.stride;
  breakFloor({
    at, lines: faults(at, radius, hard ? 6 : 4), plates: platesRound(at, radius * (hard ? 1.2 : 1.5), hard ? 2 : 1, { x: Infinity, z: Infinity }, 2.6, back),
    lit: 'fire', runs: 14, glows: hard ? 1.3 : 1, light: 0.8, strong: hard ? 0.8 : 0.5, eyes,
  });
  dustWall(at, hard ? 2.4 : 1.2, hard ? 16 : 6, 2.4, back);
}

/** The floor torn up all along his way, a length at a time as he covers it: told where he is each frame. (Broken at his strides alone,
 *  he left two small cracks behind him and looked to be jogging.) */
export function chargeFurrow(from: Flat, way: Flat, eyes: boolean) {
  const last = { x: from.x, z: from.z }, heading = Math.atan2(way.x, way.z), { tears } = CHARGE_LOOK;
  return (at: Flat): void => {
    const gone = (at.x - last.x) * way.x + (at.z - last.z) * way.z;
    if (gone < tears) return;
    const line = Array.from({ length: 5 }, (_, i) => {
      const on = gone * i / 4, off = i % 4 ? rand(-0.2, 0.2) : 0;
      return { x: last.x + way.x * on + way.z * off, z: last.z + way.z * on - way.x * off, ran: on, wide: 0.085 };
    });
    const plates = [-1, 1, Math.random() < 0.5 ? -1 : 1].map((side) => {
      const on = rand(0, gone), off = side * rand(0.3, 0.75);
      return plateAt(last.x + way.x * on + way.z * off, last.z + way.z * on - way.x * off, heading + side * 1.2, on, rand(0.26, 0.6));
    });
    breakFloor({ at: { ...last }, lines: [line], plates, lit: 'fire', runs: 24, glows: 1.1, light: 0.75, strong: 0.45, eyes });
    last.x = at.x;
    last.z = at.z;
  };
}

/** What he meets struck at `at` as he comes on along `way`: a burst of light between them, and dust beaten out of it to both sides.
 *  (Sparks alone were beads about its waist.) */
export function ramBurst(at: Vec3, way: Flat): void {
  const x = at.x - way.x * 0.3, z = at.z - way.z * 0.3;
  particles.glow.spawn({
    x, y: at.y, z, vx: way.x * 8, vy: 0, vz: way.z * 8, life: 0.12, size: rand(0.7, 1.3), sizeEnd: 0.3, color: col(0xffd9a0, 2.4), colorEnd: col(0xc04a10, 0.4),
  });
  // (sparks torn along the way it's driven, no two foes' alike: three even puffs at the hip were cotton)
  for (let i = 0; i < 9; i++) {
    const aside = rand(-4, 4), on = rand(6, 15);
    particles.glow.spawn({
      x, y: at.y + rand(-0.4, 0.5), z, vx: way.x * on + way.z * aside, vy: rand(-1, 5), vz: way.z * on - way.x * aside,
      life: rand(0.15, 0.4), size: rand(0.04, 0.09), sizeEnd: 0.01, color: col(0xffc070, 2.6), colorEnd: col(0xc04010, 0.4), gravity: 9, drag: 1,
    });
  }
  for (let i = 0; i < 7; i++) {
    const aside = rand(-5, 5), on = rand(4, 9);
    particles.smoke.spawn({
      x, y: at.y + rand(-0.3, 0.3), z, vx: way.x * on + way.z * aside, vy: rand(0.5, 3), vz: way.z * on - way.x * aside,
      life: rand(0.25, 0.5), size: rand(0.12, 0.22), sizeEnd: rand(0.4, 0.8), color: col(0x5e5142), alpha: 0.45, drag: 3,
    });
  }
}

/** The dust a foe's heels plough up as he drives it before him. */
export function heelDust(at: Flat, way: Flat): void {
  particles.smoke.spawn({
    x: at.x + rand(-0.2, 0.2), y: groundHeight(at.x, at.z) + 0.12, z: at.z + rand(-0.2, 0.2), vx: way.x * rand(2, 5) + rand(-1, 1), vy: rand(0.4, 1.4),
    vz: way.z * rand(2, 5) + rand(-1, 1), life: rand(0.4, 0.8), size: rand(0.4, 0.65), sizeEnd: rand(1.3, 2), color: col(0x8c7a66), alpha: 0.5, drag: 2.5,
  });
}

/** The ground ahead of `at` burst open along `way` as he stops dead, with `room` m before him to break. */
export function stopBreaks(at: Flat, way: Flat, eyes: boolean, room: number): void {
  const { round } = CHARGE_LOOK, stop = Math.min(CHARGE_LOOK.stop, Math.max(1, room)), heading = Math.atan2(way.x, way.z);
  // (through his own eyes further on: under them it broke below the view)
  const on = Math.min(eyes ? 1.5 : 0.45, room), foot = { x: at.x + way.x * on, z: at.z + way.z * on };
  breakFloor({
    at: foot, lines: faults(foot, stop, 7, round, heading), plates: platesRound(foot, stop, 3, at, round, heading),
    lit: 'fire', runs: 19, glows: 1.9, light: 1, strong: 1.6, eyes,
  });
  dustWall(foot, stop * 1.2, eyes ? 30 : 36, round * 1.3, heading);
}

/** What he leaves behind him as he runs along `way`, a puff or two a frame: the dust his boots tear up, thrown back and out to both
 *  sides, and grit off the floor. (Rings of air burst open round him were a bubble he ran in.) */
export function chargeWake(at: Flat, way: Flat): void {
  const floor = groundHeight(at.x, at.z);
  for (const side of [-1, 1]) {
    const out = side * rand(0.9, 2.4), back = rand(1, 3), off = side * rand(0.15, 0.5);
    particles.smoke.spawn({
      x: at.x - way.x * 0.5 + way.z * off, y: floor + rand(0.1, 0.35), z: at.z - way.z * 0.5 - way.x * off,
      vx: way.z * out - way.x * back, vy: rand(0.8, 2.2), vz: -way.x * out - way.z * back,
      life: rand(0.6, 1.1), size: rand(0.3, 0.6), sizeEnd: rand(1.2, 2.2), color: col(0x8c7a66), alpha: 0.5, drag: 2.2,
    });
    // (stones among it, hard edged: the dust alone was a soft blur)
    for (let i = 0; i < 2; i++) particles.smoke.spawn({
      x: at.x + way.z * off, y: floor + 0.05, z: at.z - way.x * off,
      vx: way.z * out * 1.4 - way.x * rand(1, 5), vy: rand(2.5, 6), vz: -way.x * out * 1.4 - way.z * rand(1, 5),
      life: rand(0.5, 0.9), size: rand(0.05, 0.13), sizeEnd: 0.05, color: col(0xa08c74), alpha: 1, gravity: 14, drag: 0.4,
    });
  }
}

/** One of each, for the loading screen's warm-up. */
export const chargeSamples = (): Mesh[] => breakSamples();
