// The Berserker's Pounce as the ground and the air show it: the floor kicked out from under him as he springs, fire streaming off
// his fists as he comes down, and the floor broken outward by his weight, by how high he came from. (A leap of sixteen metres over
// the old puff of dust read as a slide.)
import { type Node } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { POUNCE } from '../data/balance';
import { rand } from '../util';
import type { Player } from '../entities/player';
import { breakFloor, dustWall } from './heavedFloor';
import { particles, col } from './particles';
import { faults, platesRound } from './wrathBreaks';

interface Flat { x: number; z: number }

/** the kick's break under him (m), the landing's cracks, how long they glow (s) and how bright they are */
export const POUNCE_LOOK = tunable('pounceLook', { kick: 1.3, cracks: 9, runs: 22, glows: 1.1, light: 0.8 });

/** The floor kicked out behind him at `at` as he springs along `way`: nothing for a hop (`hard` 0 to 1, a whole leap's). */
export function springBreaks(player: Player, at: Flat, way: Flat, hard: number): void {
  if (hard < 0.3) return;
  const back = Math.atan2(-way.x, -way.z), radius = POUNCE_LOOK.kick * (0.6 + 0.4 * hard);
  breakFloor({
    at, lines: faults(at, radius, 5, Math.PI, back), plates: [], lit: 'fire', runs: POUNCE_LOOK.runs, glows: POUNCE_LOOK.glows * 0.6,
    light: POUNCE_LOOK.light, strong: 0.5 * hard, eyes: player.eyes,
  });
  dustWall(at, radius, Math.round(12 * hard), Math.PI, back);
}

/** Fire off his two fists, `strong` (0 to 1) of it, streaming back up the way he falls. */
export function fistsBurn(player: Player, strong: number): void {
  const joints = player.model.joints;
  if (!joints || player.eyes || strong <= 0) return;
  for (const hand of [joints.handL, joints.handR] as Node[]) {
    const { elements } = hand.matrixWorld;
    for (let i = 0; i < 2; i++) {
      particles.glow.spawn({
        x: elements[12] + rand(-0.06, 0.06), y: elements[13] + rand(-0.06, 0.06), z: elements[14] + rand(-0.06, 0.06),
        vx: rand(-0.4, 0.4), vy: rand(0.6, 2), vz: rand(-0.4, 0.4), life: rand(0.14, 0.26), size: rand(0.14, 0.2) * (0.5 + 0.5 * strong), sizeEnd: 0.02,
        color: col(0xffa040, 1.5 * strong), colorEnd: col(0xc02008, 0.3), gravity: 0, drag: 2,
      });
    }
  }
}

/** The floor broken before him where he comes down at `at`, over all it knocks down (`POUNCE.fells`) along `way`, `hard` (0 to 1) by
 *  how high he came from. */
export function landingBreaks(player: Player, at: Flat, way: Flat, hard: number): void {
  if (hard < 0.3) return;
  const { reach, arc } = POUNCE.fells, radius = reach * (0.6 + 0.4 * hard), heading = Math.atan2(way.x, way.z);
  breakFloor({
    at, lines: faults(at, radius, Math.round(POUNCE_LOOK.cracks * (0.6 + 0.4 * hard)), arc, heading),
    plates: platesRound(at, radius, hard > 0.7 ? 3 : 2, player.pos, arc, heading),
    lit: 'fire', runs: POUNCE_LOOK.runs, glows: POUNCE_LOOK.glows, light: POUNCE_LOOK.light, strong: 0.4 + 0.6 * hard, eyes: player.eyes,
  });
  dustWall(at, radius, Math.round(14 + 26 * hard), arc, heading);
}
