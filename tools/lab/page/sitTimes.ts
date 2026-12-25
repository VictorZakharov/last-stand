// How far he is through a sit he goes by a motion for (`src/entities/sitMotions.ts`), and how long he takes up again:
// its own time has all of it, his hands' too, where a sit of his class's has a stage for his hands either side.
import { SIT } from '../../../src/entities/sitting';
import { hurriedAt } from '../../../src/entities/bakedMotion';
import { motionNamed } from '../../../src/entities/sitMotions';
import type { SitState } from '../../../src/types';

const RATE = 60;
/** how much of the whole he undoes as he stirs, still sat */
const STIRS = 0.05;

/** The motion he sits by, or none. */
const motionOf = (pose: SitState) => (pose.motion ? motionNamed(pose.motion) ?? null : null);

/** How much of his motion there is to undo, 0 up and 1 sat with all of it done; null where he sits by none. */
export function motionLeft(pose: SitState): number | null {
  const motion = motionOf(pose);
  if (!motion) return null;
  const { frames, rests: [down, up] } = motion;
  const at = (pose.at ?? 0) * RATE;
  if (at <= down) return at >= down - 0.01 ? 1 : at / down;
  if (at < up) return 1 - STIRS * (at - down) / (up - down);
  return (1 - STIRS) * (1 - (at - up) / (frames - up));
}

/** How long he takes up by his motion in a hurry (s); null where he sits by none. */
export function motionRises(pose: SitState): number | null {
  const motion = motionOf(pose);
  if (!motion) return null;
  let seconds = SIT.stirs;
  for (let frame = motion.rests[1]; frame < motion.frames; frame++) {
    seconds += 1 / RATE / hurriedAt(motion, frame, SIT.hurries, SIT.heaves);
  }
  return seconds;
}
