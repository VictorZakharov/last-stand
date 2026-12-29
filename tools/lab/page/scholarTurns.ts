// How fast Brother Hollis turns about on his rounds: an old man, he spun from his table to his shelves at some 270
// degrees a second (found by a reviewer of the clips, who saw him side on in one picture and turned in the next).
import { Maths, Quat, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Rounds } from '../../../src/world/scholarRounds';

/** how long a stretch his turning is read over (frames): a quarter of a second, as an eye takes a turn in */
const OVER = 15;
/** the fastest he may turn over such a stretch (degrees a second) */
const TURNS_MOST = 150;

/** Watches the way he faces, frame by frame. */
export class TurnWatch {
  /** the fastest he has turned (degrees a second), and what he was doing */
  fastest = 0;
  private at = '';
  private readonly facings: Vec3[] = [];

  constructor(private readonly s: Scholar, private readonly rounds: Rounds) {}

  /** A frame of him. */
  frame(): void {
    const facing = new Vec3(0, 0, 1).applyQuaternion(this.s.root.getWorldQuaternion(new Quat())).setY(0).normalize();
    this.facings.push(facing);
    if (this.facings.length <= OVER) return;
    const turned = Maths.radToDeg(this.facings.shift()!.angleTo(facing));
    const speed = turned / (OVER / 60);
    if (speed <= this.fastest) return;
    this.fastest = speed;
    this.at = this.rounds.doing;
  }

  /** Frames of his went by unread (stepped for a picture): his turning is read afresh from here. */
  skipped(): void {
    this.facings.length = 0;
  }

  /** What was read, in words. */
  line(): string {
    return `he turns about at ${this.fastest.toFixed(0)}° a second at most (${this.at || 'never'})`;
  }
}

/** The problem with how fast he turned about in the round `name`, if he did. */
export function spunAbout(name: string, turns: TurnWatch): string[] {
  if (turns.fastest <= TURNS_MOST) return [];
  return [`rounds (${name}): ${turns.line()}, more than ${TURNS_MOST}`];
}
