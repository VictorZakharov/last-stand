// Steering on flat ground, without a game boot. Only the input is scripted. The body's path comes from the
// same limited grip as the Warrior in play, so a key reversal has to brake before it can push him back.
import { Vec3 } from '../../src/engine/api/index.ts';
import warrior from '../../src/data/classes/warrior';
import { stepVelocity, WEIGHTY } from '../../src/entities/movement';
import { angleDamp, clamp } from '../../src/util';

/** The same simulation clock as a pose studio strike. */
export const HZ = 60;
/** The speed asked of the Warrior at full input, before he brakes or turns. */
export const SPEED = warrior.base.moveSpeed;
// Player.pivoting and the weighted turn limit in Player.update. Importing Player would boot the whole game.
const PIVOT_BELOW = 4.6;
const TURN_RATE = 5.6;
const SQUARE = Math.PI / 2;

interface Course {
  name: string;
  heading: (seconds: number) => number;
  /** Time of key release, in seconds. Keep steering at full input if omitted. */
  release?: number;
}

const COURSES: Record<string, Course> = {
  run: { name: 'Straight', heading: () => 0 },
  stop: { name: 'Run to idle', heading: () => 0, release: 0.6 },
  cuts: {
    name: '90° cuts',
    heading: (at) => {
      if (at < 0.2) return 0;
      if (at < 1.3) return SQUARE;
      if (at < 2.4) return 0;
      return -SQUARE;
    },
  },
  curve: {
    name: 'S-curve',
    heading: (at) => 1.04 * Math.sin(2 * Math.PI * at / 3.2),
  },
  swerve: {
    name: 'Quick swerves',
    heading: (at) => {
      if (at < 0.2 || at >= 2.6) return 0;
      return Math.round((at - 0.2) * HZ) % 48 < 24 ? SQUARE / 2 : -SQUARE / 2;
    },
  },
  reverse: {
    name: '180° pivots',
    heading: (at) => at < 0.3 || at >= 2.1 ? 0 : -Math.PI,
  },
};

/** A tick on a steering course. The full velocity request goes to the torso even while the legs brake. */
export interface RunningStep {
  position: Vec3;
  goal: Vec3;
  speed: number;
  yaw: number;
  facesWay: boolean;
  aside: number;
  braking: boolean;
}

/** Advance a run by steering commands, never by placing a foot or forcing the character onto a spline. */
export function runCourse(from: string, seconds: number) {
  const course = COURSES[from];
  if (!course) throw new Error(`choose a run with --from ${Object.keys(COURSES).join(', ')}`);
  const steps: RunningStep[] = [];
  const velocity = new Vec3(0, 0, SPEED);
  const position = new Vec3(0, 0, -SPEED / HZ);
  let yaw = 0;
  for (let frame = 0; frame <= Math.round(seconds * HZ); frame++) {
    const at = frame / HZ;
    const heading = course.heading(at);
    const sent = at < (course.release ?? Infinity) ? SPEED : 0;
    const goal = new Vec3(Math.sin(heading) * sent, 0, Math.cos(heading) * sent);
    stepVelocity(velocity, goal, 1 / HZ, WEIGHTY);
    position.addScaledVector(velocity, 1 / HZ);
    const speed = velocity.length();
    const against = velocity.dot(goal) < -0.5 * speed * sent;
    const pivot = sent > 0 && (speed < 0.5 || (speed < PIVOT_BELOW && against));
    const facesWay = speed > 0.5 || pivot;
    if (facesWay) {
      const way = pivot ? goal : velocity;
      const eased = angleDamp(yaw, Math.atan2(way.x, way.z), 14, 1 / HZ);
      yaw += clamp(eased - yaw, -TURN_RATE / HZ, TURN_RATE / HZ);
    }
    const aside = Math.cos(yaw) * velocity.x - Math.sin(yaw) * velocity.z;
    const braking = against && speed >= PIVOT_BELOW;
    steps.push({ position: position.clone(), goal, speed, yaw, facesWay, aside, braking });
  }
  return { name: course.name, steps };
}
