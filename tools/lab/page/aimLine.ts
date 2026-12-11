// Where the ranger's aim line starts, against the arrow it is drawn from (tools/lab `aimline`; from the owner's
// screenshots of the red line crossing the hero's torso, off the arrow). The line was made while the hero's turn was
// still being worked out, before the pose was made that frame, so it started from the arrow as the frame before had
// it: as far off it as the arrow moved in a frame, 21 cm in a quick turn, on every bow (it was main's too).
// Each bow base is drawn and held, then the aim is whipped across three headings; every frame the line's first point
// is held to the arrow's middle as it stands now (`ORIGIN_MOST`), and, once the pose has caught up (`SETTLED_FROM`
// frames after the whip), its direction to the arrow's (`ANGLE_MOST`).
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes';
import { laserPaths } from '../../../src/fx/aimLaser';
import type { Lab, Report } from './lab';

export interface AimLineOptions {
  /** the line made before the pose is made, as it was: its origin lags the arrow, and must be caught */
  canary: boolean;
}

/** how far the line's first point may stand off the arrow's middle (m), and how far its direction off the arrow's (deg) */
const ORIGIN_MOST = 0.03;
const ANGLE_MOST = 1;
/** the aim whipped across these headings from where he faces (deg), each held for `WHIP_FRAMES`, the pose settled by `SETTLED_FROM` */
const HEADINGS = [120, -100, 40];
const WHIP_FRAMES = 60;
const SETTLED_FROM = 45;
/** the frames the draw is held before the first whip, and how far ahead and high the aim is (m) */
const DRAW_FRAMES = 60;
const AIM_AHEAD = 8;
const AIM_HEIGHT = 1.3;

/** One frame's line: how far its first point is off the arrow's middle (m) and its direction off the arrow's (deg). */
interface Reading {
  origin: number;
  angle: number;
}

/** The line shown now against the arrow as posed now (the model's nocked arrow's middle and its head), or null. */
function readLine(lab: Lab): Reading | null {
  const path = laserPaths()[0];
  const model = lab.model;
  if (!path || path.pts.length < 3 || !model.tip || !model.arrowHead) return null;
  const middle = model.tip.getWorldPosition(new Vec3());
  const axis = model.arrowHead.getWorldPosition(new Vec3()).sub(middle).normalize();
  const first = path.pts[0];
  const direction = path.pts[1].clone().sub(first).normalize();
  return { origin: first.distanceTo(middle), angle: (Math.acos(Math.min(1, direction.dot(axis))) * 180) / Math.PI };
}

/** The line made at once, before the pose, as the game once did (the hero's `afterPose` run the moment it is set). */
function plantOldOrder(): void {
  Object.defineProperty(G.player, 'afterPose', { configurable: true, get: () => null, set: (made: (() => void) | null) => made?.() });
}

/** Each bow base drawn and the aim whipped about: the line must start on the arrow on every frame. */
export async function aimLine(lab: Lab, options: AimLineOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const hero = G.player;
  for (const base of CLASSES.ranger.bases?.weapon ?? []) {
    const gear = { ...hero.gear, weapon: base, twoHanded: true };
    await lab.setup({ nocked: true });
    hero.gear = gear;
    lab.model.setGear?.(gear);
    if (options.canary) plantOldOrder();
    const facing = hero.facing;
    const at = (deg: number): Vec3 => {
      const yaw = facing + (deg * Math.PI) / 180;
      return new Vec3(hero.pos.x + Math.sin(yaw) * AIM_AHEAD, AIM_HEIGHT, hero.pos.z + Math.cos(yaw) * AIM_AHEAD);
    };
    await lab.step(DRAW_FRAMES, () => ({ aim: at(0), sight: at(0), m0: true }));
    let worstOrigin = 0, worstAngle = 0, seen = 0;
    for (const heading of HEADINGS) {
      let frame = 0;
      await lab.step(WHIP_FRAMES, () => ({ aim: at(heading), sight: at(heading), m0: true }), () => {
        const read = readLine(lab);
        if (read) seen++;
        if (read) worstOrigin = Math.max(worstOrigin, read.origin);
        if (read && frame++ >= SETTLED_FROM) worstAngle = Math.max(worstAngle, read.angle);
      });
    }
    if (!options.canary) delete (hero as { afterPose?: unknown }).afterPose;
    lines.push(`${base}: line seen ${seen} frames; worst origin ${(worstOrigin * 100).toFixed(1)} cm, settled direction ${worstAngle.toFixed(2)} deg`);
    if (!seen) problems.push(`${base}: no aim line shown`);
    if (worstOrigin > ORIGIN_MOST) problems.push(`${base}: the aim line started ${(worstOrigin * 100).toFixed(0)} cm off the arrow (at most ${ORIGIN_MOST * 100})`);
    if (worstAngle > ANGLE_MOST) problems.push(`${base}: the settled line ran ${worstAngle.toFixed(1)} deg off the arrow (at most ${ANGLE_MOST})`);
  }
  return { text: lines.join('\n'), problems };
}
