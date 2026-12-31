// The foes near the hero frame to frame, as the crowd closes round him: how often one's step turns back on the one
// before (a foe shoved to and fro by its neighbours: jitter), and how often its pose changes between standing and
// walking (the swarm's pose bank plays the walk past a share of its pace, `walk_from`: a foe whose pace hovers there
// changes clip every frame). Either reads as a flicker in a crowd (from play: "when enemies are swarming around
// player, it flickers lots... in the center").
import type { Enemy } from '../../../src/entities/enemy';
import { SC_OUT_PACKED, SC_OUT_WALKS } from '../../../src/entities/swarmCoreBridge';
import { G } from '../../../src/state';

/** foes this near the hero are watched (m) */
const NEAR = 8;
/** the bands of distance from the hero the turned-back steps are told apart by (m, each band's outer edge) */
const BANDS = [2.5, 5, NEAR];
/** a step shorter than this is standing still: its way isn't read (m) */
const STILL_STEP = 0.002;
/** the share of its pace past which the swarm's pose bank plays the walk (`TUNING`'s `walk_from`) */
const WALK_FROM = 0.15;

/** Each near foe's deepest overlap with another near foe, a share of the two radii's sum (0: none). */
function overlapsOf(near: readonly Enemy[]): number[] {
  return near.map((foe) => {
    let deepest = 0;
    for (const other of near) {
      if (other === foe) continue;
      const room = foe.radius + other.radius;
      const apart = Math.hypot(foe.pos.x - other.pos.x, foe.pos.z - other.pos.z);
      deepest = Math.max(deepest, 1 - apart / room);
    }
    return deepest;
  });
}

/** Frame-to-frame motion readings for approaching enemies. */
export interface Jitter {
  frame(): void;
  lines(): string[];
}

interface Watched {
  x: number;
  z: number;
  stepX: number;
  stepZ: number;
  walking: boolean | null;
}

/** Whether a foe walks as drawn: a copy the kept swarm packed by the clip it chose (`SC_OUT_WALKS`), else by the
 *  pose bank's rule, its speed past `WALK_FROM` of its pace. */
function walksNow(foe: Enemy): boolean {
  if ((foe.swarmOutFlags & SC_OUT_PACKED) !== 0) return (foe.swarmOutFlags & SC_OUT_WALKS) !== 0;
  return Math.hypot(foe.vel.x, foe.vel.z) / Math.max(foe.speed, 1e-3) > WALK_FROM;
}

/** Track motion discontinuities as the crowd closes in. */
export function watchJitter(foes: readonly Enemy[]): Jitter {
  const seen = new Map<Enemy, Watched>();
  let steps = 0;
  let turnedBack = 0;
  let poses = 0;
  let poseChanged = 0;
  /** each turned-back step's length (m) */
  const backLengths: number[] = [];
  const bandSteps = BANDS.map(() => 0);
  const bandBack = BANDS.map(() => 0);
  /** each near foe's deepest overlap, every frame */
  const overlaps: number[] = [];
  return {
    frame() {
      const hero = G.player.pos;
      const near = foes.filter((foe) => foe.alive && Math.hypot(foe.pos.x - hero.x, foe.pos.z - hero.z) <= NEAR);
      overlaps.push(...overlapsOf(near));
      for (const foe of foes) {
        const away = Math.hypot(foe.pos.x - hero.x, foe.pos.z - hero.z);
        if (!foe.alive || away > NEAR) {
          seen.delete(foe);
          continue;
        }
        const walking = walksNow(foe);
        const last = seen.get(foe);
        if (!last) {
          seen.set(foe, { x: foe.pos.x, z: foe.pos.z, stepX: 0, stepZ: 0, walking });
          continue;
        }
        const stepX = foe.pos.x - last.x;
        const stepZ = foe.pos.z - last.z;
        const moved = Math.hypot(stepX, stepZ) > STILL_STEP && Math.hypot(last.stepX, last.stepZ) > STILL_STEP;
        if (moved) {
          steps++;
          const band = BANDS.findIndex((edge) => away <= edge);
          bandSteps[band]++;
          if (stepX * last.stepX + stepZ * last.stepZ < 0) {
            turnedBack++;
            bandBack[band]++;
            backLengths.push(Math.hypot(stepX, stepZ));
          }
        }
        poses++;
        if (last.walking !== walking) poseChanged++;
        seen.set(foe, { x: foe.pos.x, z: foe.pos.z, stepX, stepZ, walking });
      }
    },
    lines() {
      const share = (part: number, whole: number): string => `${(100 * part / Math.max(1, whole)).toFixed(1)}%`;
      const sorted = backLengths.toSorted((a, b) => a - b);
      const overlapSorted = overlaps.toSorted((a, b) => a - b);
      const overlapAt = (at: number): string => (overlapSorted[Math.floor(at * (overlapSorted.length - 1))] ?? 0)
        .toFixed(2);
      const cm = (at: number): string => ((sorted[Math.floor(at * (sorted.length - 1))] ?? 0) * 100).toFixed(1);
      return [`the foes within ${NEAR} m of the hero: ${share(turnedBack, steps)} of their steps turned back on the `
        + `step before (of ${steps}; such a step ${cm(0.5)} cm in the median, ${cm(0.9)} at the 90th), `
        + `their pose changed between standing and walking in ${share(poseChanged, poses)}`
        + ` of their frames (of ${poses})`,
        `  turned back by distance from the hero: ${BANDS.map((edge, band) => `to ${edge} m `
          + `${share(bandBack[band], bandSteps[band])} of ${bandSteps[band]}`).join(', ')}`,
        `  their deepest overlap with another, a share of their two radii: ${overlapAt(0.5)} in the median, `
          + `${overlapAt(0.9)} at the 90th`];
    },
  };
}
